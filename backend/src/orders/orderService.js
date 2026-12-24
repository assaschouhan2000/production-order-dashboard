const { ConflictError, NotFoundError } = require('../shared/errors');
const { canTransition } = require('./orderStatus');
const { priorityScore, priorityLevel } = require('./priority');

/** Business rules. Knows nothing about HTTP or SQL, so it can move to its own service later. */
function createOrderService({ repository, getToday }) {
  function withPriority(order, today) {
    const score = priorityScore(order, today);
    return { ...order, priority: { score, level: priorityLevel(score) } };
  }

  return {
    listOrders(query) {
      const today = getToday();
      const { orders, total } = repository.list({ ...query, today });
      return {
        data: orders.map((order) => withPriority(order, today)),
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      };
    },

    createOrder(newOrder) {
      return withPriority(repository.create(newOrder), getToday());
    },

    changeStatus(id, status) {
      const order = repository.findById(id);
      if (!order) throw new NotFoundError(`Order ${id} doesn't exist.`);
      if (order.status === status) return withPriority(order, getToday()); // safe to retry
      if (!canTransition(order.status, status)) {
        throw new ConflictError(`An order can't go from ${order.status} to ${status}.`);
      }

      const updated = repository.updateStatus(id, order.status, status);
      if (!updated) {
        throw new ConflictError('Someone else just changed this order. Refresh and try again.');
      }
      return withPriority(updated, getToday());
    },
  };
}

module.exports = { createOrderService };
