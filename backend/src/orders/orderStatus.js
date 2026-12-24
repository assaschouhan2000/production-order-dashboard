
const STATUS = Object.freeze({
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  ON_HOLD: 'On Hold',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
});

const STATUSES = Object.freeze(Object.values(STATUS));

const CLOSED_STATUSES = Object.freeze([
  STATUS.COMPLETED,
  STATUS.CANCELLED,
]);

/**
 * Defines the allowed order status transitions.
 * Cancelled is a final state.
 */
const NEXT_STATUSES = Object.freeze({
  [STATUS.PENDING]: Object.freeze([
    STATUS.IN_PROGRESS,
    STATUS.ON_HOLD,
    STATUS.CANCELLED,
  ]),

  [STATUS.IN_PROGRESS]: Object.freeze([
    STATUS.COMPLETED,
    STATUS.PENDING,
    STATUS.ON_HOLD,
    STATUS.CANCELLED,
  ]),

  [STATUS.ON_HOLD]: Object.freeze([
    STATUS.IN_PROGRESS,
    STATUS.PENDING,
    STATUS.CANCELLED,
  ]),

  [STATUS.COMPLETED]: Object.freeze([
    STATUS.IN_PROGRESS,
  ]),

  [STATUS.CANCELLED]: Object.freeze([]),
});

/**
 * Checks whether a status belongs to the supported status list.
 */
const isValidStatus = (status) =>
  STATUSES.includes(status);

/**
 * Checks whether an order is in a closed state.
 */
const isClosed = (status) =>
  CLOSED_STATUSES.includes(status);

/**
 * Checks whether an order can move from one status to another.
 * Invalid statuses and unsupported transitions return false.
 */
const canTransition = (from, to) => {
  if (!isValidStatus(from) || !isValidStatus(to)) {
    return false;
  }

  return NEXT_STATUSES[from].includes(to);
};

/**
 * Certain transitions require an explanation.
 */
const needsReason = (from, to) =>
  to === STATUS.ON_HOLD ||
  to === STATUS.CANCELLED ||
  from === STATUS.COMPLETED;

/**
 * Quantity can only be edited before production starts
 * or while an order is on hold.
 */
const canEditQuantity = (status) =>
  status === STATUS.PENDING ||
  status === STATUS.ON_HOLD;

module.exports = {
  STATUS,
  STATUSES,
  NEXT_STATUSES,
  CLOSED_STATUSES,
  isValidStatus,
  isClosed,
  canTransition,
  needsReason,
  canEditQuantity,
};
