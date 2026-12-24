const { inTransaction } = require('../db/connection');
const { CLOSED_STATUSES } = require('./orderStatus');
const { priorityScore } = require('./priority');

// Only these fixed strings ever reach ORDER BY, so user input is never put into SQL.
const SORT_SQL = {
  priority: `priority_score(due_date, status, customer_importance, blocks_other_orders,
                            quantity, priority_override, @today)`,
  dueDate: 'due_date',
  quantity: 'quantity',
  id: 'id',
};

// The only columns a change may touch.
const COLUMNS = { status: 'status', quantity: 'quantity', priorityOverride: 'priority_override' };

const CLOSED_SQL = CLOSED_STATUSES.map((status) => `'${status}'`).join(', ');

const toOrder = (row) =>
  row && {
    id: row.id,
    productName: row.product_name,
    customerName: row.customer_name,
    customerImportance: row.customer_importance,
    blocksOtherOrders: row.blocks_other_orders === 1,
    quantity: row.quantity,
    status: row.status,
    priorityOverride: row.priority_override,
    dueDate: row.due_date,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

/** All SQL for orders lives here. Moving to PostgreSQL means replacing this file only. */
function createOrderRepository(db) {
  // Lets SQL sort by the same formula the API returns, so there is one source of truth.
  db.function(
    'priority_score',
    { deterministic: true },
    (dueDate, status, customerImportance, blocksOtherOrders, quantity, priorityOverride, today) =>
      priorityScore(
        { dueDate, status, customerImportance, blocksOtherOrders, quantity, priorityOverride },
        today,
      ),
  );

  const statements = {
    findById: db.prepare('SELECT * FROM orders WHERE id = ?'),
    insert: db.prepare(
      `INSERT INTO orders (product_name, customer_name, customer_importance, blocks_other_orders,
                           quantity, due_date)
       VALUES (@productName, @customerName, @customerImportance, @blocksOtherOrders,
               @quantity, @dueDate)
       RETURNING *`,
    ),
    insertActivity: db.prepare(
      `INSERT INTO order_activity (order_id, change, old_value, new_value, reason, username)
       VALUES (@orderId, @change, @oldValue, @newValue, @reason, @username)`,
    ),
    listActivity: db.prepare(
      `SELECT id, change, old_value AS oldValue, new_value AS newValue, reason, username,
              created_at AS createdAt
       FROM order_activity WHERE order_id = ? ORDER BY id DESC`,
    ),
  };

  return {
    list({ page, pageSize, status, overdue, search, sort, direction, today }) {
      const conditions = [];
      const params = {};
      if (status) {
        conditions.push('status = @status');
        params.status = status;
      }
      if (overdue) {
        conditions.push(`due_date < @today AND status NOT IN (${CLOSED_SQL})`);
        params.today = today;
      }
      if (search) {
        conditions.push(
          `(product_name LIKE @search ESCAPE '\\' OR customer_name LIKE @search ESCAPE '\\')`,
        );
        params.search = `%${escapeLike(search)}%`;
      }
      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const order = `${SORT_SQL[sort]} ${direction === 'asc' ? 'ASC' : 'DESC'}`;

      const { total } = db.prepare(`SELECT COUNT(*) AS total FROM orders ${where}`).get(params);
      const rows = db
        .prepare(`SELECT * FROM orders ${where} ORDER BY ${order}, id ASC LIMIT @limit OFFSET @offset`)
        .all({
          ...params,
          ...(sort === 'priority' && { today }),
          limit: pageSize,
          offset: (page - 1) * pageSize,
        });
      return { orders: rows.map(toOrder), total };
    },

    findById: (id) => toOrder(statements.findById.get(id)),

    /** Saves the order and its first activity entry together. */
    create(order, username) {
      return inTransaction(db, () => {
        const row = statements.insert.get({
          ...order,
          blocksOtherOrders: Number(order.blocksOtherOrders),
        });
        statements.insertActivity.run({
          orderId: row.id,
          change: 'created',
          oldValue: null,
          newValue: row.status,
          reason: null,
          username,
        });
        return toOrder(row);
      });
    },

    /**
     * Saves one change and its activity entry together. Returns undefined, and saves nothing,
     * if the order is no longer at the version the change was based on.
     */
    update({ id, version, field, value, activity }) {
      return inTransaction(db, () => {
        const row = db
          .prepare(
            `UPDATE orders
             SET ${COLUMNS[field]} = @value, version = version + 1,
                 updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id = @id AND version = @version RETURNING *`,
          )
          .get({ id, version, value });
        if (row) statements.insertActivity.run({ orderId: id, ...activity });
        return toOrder(row);
      });
    },

    listActivity: (id) => statements.listActivity.all(id),
  };
}

module.exports = { createOrderRepository };
