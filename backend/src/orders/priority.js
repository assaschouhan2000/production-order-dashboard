const { daysBetween } = require('../shared/dates');
const { STATUS } = require('./orderStatus');

const URGENCY_WEIGHT = 0.7;
const QUANTITY_WEIGHT = 0.3;
const URGENCY_WINDOW_DAYS = 30; // due this far away or later adds no urgency
const LARGE_ORDER_QUANTITY = 1000; // this many units or more counts as a full-size order

const clamp = (value) => Math.min(Math.max(value, 0), 1);

/**
 * Mock "AI" priority from 0 to 100: a nearer due date and a larger quantity score higher.
 * It is a transparent rule rather than a model, so a manager can see why an order ranks first.
 */
function priorityScore({ quantity, dueDate, status }, today) {
  if (status === STATUS.COMPLETED) return 0;
  const urgency = clamp(1 - daysBetween(today, dueDate) / URGENCY_WINDOW_DAYS);
  const size = clamp(quantity / LARGE_ORDER_QUANTITY);
  return Math.round(100 * (URGENCY_WEIGHT * urgency + QUANTITY_WEIGHT * size));
}

function priorityLevel(score) {
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

module.exports = { priorityScore, priorityLevel };
