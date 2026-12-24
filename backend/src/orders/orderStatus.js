const STATUS = Object.freeze({
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
});

/** Which statuses an order may move to next. Completed is final. */
const ALLOWED_TRANSITIONS = Object.freeze({
  [STATUS.PENDING]: [STATUS.IN_PROGRESS],
  [STATUS.IN_PROGRESS]: [STATUS.PENDING, STATUS.COMPLETED],
  [STATUS.COMPLETED]: [],
});

const canTransition = (from, to) => ALLOWED_TRANSITIONS[from].includes(to);

module.exports = { STATUS, STATUSES: Object.values(STATUS), canTransition };
