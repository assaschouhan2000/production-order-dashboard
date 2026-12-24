const { ConflictError, NotFoundError, ValidationError } = require('../shared/errors');
const {
  NEXT_STATUSES,
  canEditQuantity,
  canTransition,
  isClosed,
  needsReason,
} = require('./orderStatus');
const { daysOverdue, priorityLevel, priorityScore } = require('./priority');

const CHANGED_BY_SOMEONE_ELSE =
  'Someone else changed this order after you opened it. Check the latest version and try again.';

const requireReason = (reason) => {
  if (!reason) throw new ValidationError({ reason: 'Enter a reason.' });
};

/** The rule for each kind of change. Each one throws if the change isn't allowed. */
const RULES = {
  status(order, status, reason) {
    if (!canTransition(order.status, status)) {
      throw new ConflictError(`An order can't go from ${order.status} to ${status}.`);
    }
    if (needsReason(order.status, status)) requireReason(reason);
  },
  quantity(order, _quantity, reason) {
    if (!canEditQuantity(order.status)) {
      throw new ConflictError(
        `The quantity can't be changed while the order is ${order.status}. ` +
          'Only Pending and On Hold orders can be edited.',
      );
    }
    requireReason(reason);
  },
  priorityOverride(order, _priority, reason) {
    if (isClosed(order.status)) {
      throw new ConflictError(`A ${order.status} order has no priority to change.`);
    }
    requireReason(reason);
  },
};

const ACTIVITY_NAMES = { status: 'status', quantity: 'quantity', priorityOverride: 'priority' };

function activityText(field, value) {
  if (field === 'priorityOverride') return value ?? 'Automatic';
  return String(value);
}

/** Business rules. Knows nothing about HTTP or SQL, so it can move to its own service later. */
function createOrderService({ repository, getToday }) {
  /** Adds everything that is worked out rather than stored. */
  function present(order, today = getToday()) {
    const score = priorityScore(order, today);
    return {
      ...order,
      daysOverdue: daysOverdue(order, today),
      priority: {
        score,
        level: priorityLevel(score),
        isManual: Boolean(order.priorityOverride) && !isClosed(order.status),
      },
      // The dashboard shows only what is allowed, without a copy of these rules.
      allowed: {
        statuses: NEXT_STATUSES[order.status].map((status) => ({
          status,
          needsReason: needsReason(order.status, status),
        })),
        quantity: canEditQuantity(order.status),
        priority: !isClosed(order.status),
      },
    };
  }

  function findOrder(id) {
    const order = repository.findById(id);
    if (!order) throw new NotFoundError(`Order ${id} doesn't exist.`);
    return order;
  }

  return {
    listOrders(query) {
      const today = getToday();
      const { orders, total } = repository.list({ ...query, today });
      return {
        data: orders.map((order) => present(order, today)),
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      };
    },

    createOrder(newOrder, username) {
      return present(repository.create(newOrder, username));
    },

    /** Changes one field of an order. `version` is the one the user was looking at. */
    changeOrder(id, { field, value, reason, version }, username) {
      const order = findOrder(id);
      if (order[field] === value) return present(order); // already done, so a retry is safe
      if (version !== undefined && version !== order.version) {
        throw new ConflictError(CHANGED_BY_SOMEONE_ELSE);
      }
      RULES[field](order, value, reason);

      const updated = repository.update({
        id,
        version: order.version,
        field,
        value,
        activity: {
          change: ACTIVITY_NAMES[field],
          oldValue: activityText(field, order[field]),
          newValue: activityText(field, value),
          reason: reason || null,
          username,
        },
      });
      if (!updated) throw new ConflictError(CHANGED_BY_SOMEONE_ELSE);
      return present(updated);
    },

    listActivity(id) {
      findOrder(id);
      return repository.listActivity(id);
    },
  };
}

module.exports = { createOrderService };
