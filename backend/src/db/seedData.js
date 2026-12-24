const { addDays } = require('../shared/dates');
const { inTransaction } = require('./connection');

// [product, customer, importance, blocks other orders, quantity, status, days from today]
const SAMPLE_ORDERS = [
  ['Aluminium bracket A12', 'Northwind Motors', 'Important', 0, 800, 'In Progress', 2],
  ['Steel shaft 20 mm', 'Borneo Pumps', 'Key', 1, 150, 'Pending', 1],
  ['Control panel housing', 'Penta Controls', 'Standard', 0, 120, 'Pending', 6],
  ['Rubber gasket set', 'Selat Marine', 'Standard', 0, 5000, 'In Progress', 9],
  ['Gearbox cover', 'Northwind Motors', 'Important', 1, 60, 'Pending', -1],
  ['Conveyor roller', 'Kinta Logistics', 'Standard', 0, 240, 'Completed', -4],
  ['Hydraulic valve body', 'Borneo Pumps', 'Key', 0, 35, 'On Hold', 14],
  ['Sensor mounting plate', 'Penta Controls', 'Standard', 0, 400, 'Completed', -2],
  ['Motor base frame', 'Kinta Logistics', 'Standard', 1, 18, 'In Progress', 4],
  ['Cable tray 2 m', 'Selat Marine', 'Standard', 0, 950, 'Pending', 21],
  ['Pump impeller', 'Borneo Pumps', 'Key', 0, 75, 'Pending', 30],
  ['Safety guard mesh', 'Kinta Logistics', 'Standard', 0, 310, 'Pending', -9],
];

/** Adds sample orders, only if the table is empty. Returns how many were added. */
function seedIfEmpty(db, today) {
  if (db.prepare('SELECT 1 FROM orders LIMIT 1').get()) return 0;
  const insertOrder = db.prepare(
    `INSERT INTO orders (product_name, customer_name, customer_importance, blocks_other_orders,
                         quantity, status, due_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertActivity = db.prepare(
    `INSERT INTO order_activity (order_id, change, new_value, reason, username)
     VALUES (?, 'created', ?, 'Sample data', 'system')`,
  );
  inTransaction(db, () => {
    for (const [product, customer, importance, blocks, quantity, status, days] of SAMPLE_ORDERS) {
      const { lastInsertRowid } = insertOrder.run(
        product, customer, importance, blocks, quantity, status, addDays(today, days),
      );
      insertActivity.run(lastInsertRowid, status);
    }
  });
  return SAMPLE_ORDERS.length;
}

module.exports = { seedIfEmpty };
