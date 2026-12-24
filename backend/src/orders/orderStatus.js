const STATUS = Object.freeze({
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  ON_HOLD: 'On Hold',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
});

/** Which statuses an order may move to next. Cancelled is final. */
const NEXT_STATUSES = Object.freeze({
  [STATUS.PENDING]: [STATUS.IN_PROGRESS, STATUS.ON_HOLD, STATUS.CANCELLED],
  [STATUS.IN_PROGRESS]: [STATUS.COMPLETED, STATUS.PENDING, STATUS.ON_HOLD, STATUS.CANCELLED],
  [STATUS.ON_HOLD]: [STATUS.IN_PROGRESS, STATUS.PENDING, STATUS.CANCELLED],
  [STATUS.COMPLETED]: [STATUS.IN_PROGRESS], // reopening an order completed by mistake
  [STATUS.CANCELLED]: [],
});

const CLOSED_STATUSES = [STATUS.COMPLETED, STATUS.CANCELLED];

const isClosed = (status) => CLOSED_STATUSES.includes(status);
const canTransition = (from, to) => NEXT_STATUSES[from].includes(to);

/** Stopping, cancelling or reopening an order has to be explained. */
const needsReason = (from, to) =>
  to === STATUS.ON_HOLD || to === STATUS.CANCELLED || from === STATUS.COMPLETED;

/** Once production has started, a new quantity would affect materials and planning. */
const canEditQuantity = (status) => status === STATUS.PENDING || status === STATUS.ON_HOLD;

module.exports = {
  STATUS,
  STATUSES: Object.values(STATUS),
  NEXT_STATUSES,
  CLOSED_STATUSES,
  isClosed,
  canTransition,
  needsReason,
  canEditQuantity,
};
