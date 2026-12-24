const { daysBetween } = require('../shared/dates');
const { isClosed } = require('./orderStatus');

/** Points each factor can add. They total 100. */
const POINTS = Object.freeze({
  dueDate: 35,
  delay: 15,
  customer: 25,
  blocksOtherOrders: 15,
  quantity: 10,
});

const DUE_DATE_WINDOW_DAYS = 30; // due this far away or later adds nothing
const LONG_DELAY_DAYS = 14; // this late or later gets all the delay points
const LARGE_ORDER_QUANTITY = 1000; // this many units or more gets all the quantity points
const CUSTOMER_SHARE = Object.freeze({ Standard: 0, Important: 0.5, Key: 1 });
const MANUAL_SCORE = Object.freeze({ High: 100, Medium: 50, Low: 0 });

const IMPORTANCE_LEVELS = Object.keys(CUSTOMER_SHARE);
const PRIORITY_LEVELS = Object.keys(MANUAL_SCORE);

const clamp = (value) => Math.min(Math.max(value, 0), 1);

function daysOverdue({ dueDate, status }, today) {
  return isClosed(status) ? 0 : Math.max(0, daysBetween(dueDate, today));
}

/**
 * Mock "AI" priority from 0 to 100. Being late adds points but doesn't win by itself: a small
 * order for a key customer, or one that blocks other orders, can still come first.
 * A manager's own choice always replaces the calculated score.
 */
function priorityScore(order, today) {
  if (isClosed(order.status)) return 0;
  if (order.priorityOverride) return MANUAL_SCORE[order.priorityOverride];

  const closeness = clamp(1 - daysBetween(today, order.dueDate) / DUE_DATE_WINDOW_DAYS);
  return Math.round(
    POINTS.dueDate * closeness +
      POINTS.delay * clamp(daysOverdue(order, today) / LONG_DELAY_DAYS) +
      POINTS.customer * CUSTOMER_SHARE[order.customerImportance] +
      POINTS.blocksOtherOrders * Number(order.blocksOtherOrders) +
      POINTS.quantity * clamp(order.quantity / LARGE_ORDER_QUANTITY),
  );
}

function priorityLevel(score) {
  if (score >= 55) return 'High';
  if (score >= 30) return 'Medium';
  return 'Low';
}

module.exports = {
  IMPORTANCE_LEVELS,
  PRIORITY_LEVELS,
  daysOverdue,
  priorityScore,
  priorityLevel,
};
