const { priorityScore } = require('./priority');

// Only these fixed strings ever reach ORDER BY, so user input is never put into SQL.
const SORT_SQL = {
  priority: 'priority_score(quantity, due_date, status, @today)',
  dueDate: 'due_date',
  quantity: 'quantity',
  id: 'id',
};

const toOrder = (row) =>
  row && {
    id: row.id,
    productName: row.product_name,
    quantity: row.quantity,
    status: row.status,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

/** All SQL for orders lives here. Moving to PostgreSQL means replacing this file only. */
function createOrderRepository(db) {
  // Lets SQL sort by the same formula the API returns, so there is one source of truth.
  db.function('priority_score', { deterministic: true }, (quantity, dueDate, status, today) =>
    priorityScore({ quantity, dueDate, status }, today),
  );

  const statements = {
    findById: db.prepare('SELECT * FROM orders WHERE id = ?'),
    insert: db.prepare(
      `INSERT INTO orders (product_name, quantity, due_date)
       VALUES (@productName, @quantity, @dueDate) RETURNING *`,
    ),
    updateStatus: db.prepare(
      `UPDATE orders SET status = @to, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = @id AND status = @from RETURNING *`,
    ),
  };

  return {
    list({ page, pageSize, status, search, sort, direction, today }) {
      const conditions = [];
      const params = {};
      if (status) {
        conditions.push('status = @status');
        params.status = status;
      }
      if (search) {
        conditions.push(`product_name LIKE @search ESCAPE '\\'`);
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

    create: (order) => toOrder(statements.insert.get(order)),

    /** Changes the status only if it is still `from`. Returns undefined if someone got there first. */
    updateStatus: (id, from, to) => toOrder(statements.updateStatus.get({ id, from, to })),
  };
}

module.exports = { createOrderRepository };
