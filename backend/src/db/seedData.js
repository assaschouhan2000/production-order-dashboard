const { addDays } = require('../shared/dates');

// [product, quantity, status, days from today]
const SAMPLE_ORDERS = [
  ['Aluminium bracket A12', 800, 'In Progress', 2],
  ['Steel shaft 20 mm', 1500, 'Pending', 1],
  ['Control panel housing', 120, 'Pending', 6],
  ['Rubber gasket set', 5000, 'In Progress', 9],
  ['Gearbox cover', 60, 'Pending', -1],
  ['Conveyor roller', 240, 'Completed', -4],
  ['Hydraulic valve body', 35, 'Pending', 14],
  ['Sensor mounting plate', 400, 'Completed', -2],
  ['Motor base frame', 18, 'In Progress', 4],
  ['Cable tray 2 m', 950, 'Pending', 21],
  ['Pump impeller', 75, 'Pending', 30],
  ['Safety guard mesh', 310, 'Pending', 11],
];

/** Adds sample orders, only if the table is empty. Returns how many were added. */
function seedIfEmpty(db, today) {
  if (db.prepare('SELECT 1 FROM orders LIMIT 1').get()) return 0;
  const insert = db.prepare(
    'INSERT INTO orders (product_name, quantity, status, due_date) VALUES (?, ?, ?, ?)',
  );
  for (const [product, quantity, status, days] of SAMPLE_ORDERS) {
    insert.run(product, quantity, status, addDays(today, days));
  }
  return SAMPLE_ORDERS.length;
}

module.exports = { seedIfEmpty };
