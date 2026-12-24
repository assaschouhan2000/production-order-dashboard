const { ValidationError } = require('../shared/errors');
const { isCalendarDate } = require('../shared/dates');
const { STATUSES } = require('./orderStatus');
const { IMPORTANCE_LEVELS, PRIORITY_LEVELS } = require('./priority');

const MAX_NAME = 120;
const MAX_REASON = 300;
const MAX_QUANTITY = 1_000_000;
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 10;
const SORT_FIELDS = ['priority', 'dueDate', 'quantity', 'id'];

function throwIfAny(errors) {
  if (Object.keys(errors).length > 0) throw new ValidationError(errors);
}

const trimmed = (value) => (typeof value === 'string' ? value.trim() : '');

function quantityError(quantity) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return 'Quantity must be a whole number of 1 or more.';
  }
  if (quantity > MAX_QUANTITY) {
    return `Quantity can't be more than ${MAX_QUANTITY.toLocaleString('en')}.`;
  }
  return null;
}

function parseNewOrder(body, today) {
  const {
    quantity,
    dueDate,
    customerImportance = 'Standard',
    blocksOtherOrders = false,
  } = body ?? {};
  const productName = trimmed(body?.productName);
  const customerName = trimmed(body?.customerName);
  const errors = {};

  if (!productName) errors.productName = 'Enter a product name.';
  else if (productName.length > MAX_NAME) {
    errors.productName = `Keep the product name to ${MAX_NAME} characters or fewer.`;
  }
  if (customerName.length > MAX_NAME) {
    errors.customerName = `Keep the customer name to ${MAX_NAME} characters or fewer.`;
  }
  if (!IMPORTANCE_LEVELS.includes(customerImportance)) {
    errors.customerImportance = `Customer importance must be one of: ${IMPORTANCE_LEVELS.join(', ')}.`;
  }
  if (typeof blocksOtherOrders !== 'boolean') {
    errors.blocksOtherOrders = 'Blocks other orders must be true or false.';
  }
  if (quantityError(quantity)) errors.quantity = quantityError(quantity);
  if (!isCalendarDate(dueDate)) errors.dueDate = 'Enter a valid due date.';
  else if (dueDate < today) errors.dueDate = "The due date can't be in the past.";

  throwIfAny(errors);
  return { productName, customerName, customerImportance, blocksOtherOrders, quantity, dueDate };
}

/** What each field of a PATCH may contain. Returns an error message, or null if it is fine. */
const CHANGE_RULES = {
  status: (value) =>
    STATUSES.includes(value) ? null : `Status must be one of: ${STATUSES.join(', ')}.`,
  quantity: quantityError,
  priorityOverride: (value) =>
    value === null || PRIORITY_LEVELS.includes(value)
      ? null
      : `Priority must be one of: ${PRIORITY_LEVELS.join(', ')}, or null for automatic.`,
};

/** A PATCH changes one thing at a time, so every activity entry has its own reason. */
function parseOrderChange(body) {
  const fields = Object.keys(CHANGE_RULES).filter((field) => body?.[field] !== undefined);
  if (fields.length !== 1) {
    throw new ValidationError({
      change: `Send exactly one of: ${Object.keys(CHANGE_RULES).join(', ')}.`,
    });
  }

  const [field] = fields;
  const value = body[field];
  const reason = trimmed(body.reason);
  const { version } = body;
  const errors = {};

  const problem = CHANGE_RULES[field](value);
  if (problem) errors[field] = problem;
  if (reason.length > MAX_REASON) {
    errors.reason = `Keep the reason to ${MAX_REASON} characters or fewer.`;
  }
  if (version !== undefined && !Number.isInteger(version)) {
    errors.version = 'Version must be a whole number.';
  }

  throwIfAny(errors);
  return { field, value, reason, version };
}

/** Reads a positive whole number from a query string or path. Returns null if it isn't one. */
function positiveInteger(value) {
  const number = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(number) && number > 0 ? number : null;
}

function parseListQuery(query) {
  const page = positiveInteger(query.page ?? '1');
  const pageSize = positiveInteger(query.pageSize ?? String(DEFAULT_PAGE_SIZE));
  const { status, overdue, search = '', sort = 'priority', direction = 'desc' } = query;
  const errors = {};

  if (!page) errors.page = 'Page must be a whole number of 1 or more.';
  if (!pageSize || pageSize > MAX_PAGE_SIZE) {
    errors.pageSize = `Page size must be between 1 and ${MAX_PAGE_SIZE}.`;
  }
  if (status !== undefined && !STATUSES.includes(status)) {
    errors.status = `Status must be one of: ${STATUSES.join(', ')}.`;
  }
  if (overdue !== undefined && overdue !== 'true') {
    errors.overdue = 'Overdue must be true, or left out.';
  }
  if (typeof search !== 'string') errors.search = 'Search must be text.';
  if (!SORT_FIELDS.includes(sort)) errors.sort = `Sort must be one of: ${SORT_FIELDS.join(', ')}.`;
  if (!['asc', 'desc'].includes(direction)) errors.direction = 'Direction must be asc or desc.';

  throwIfAny(errors);
  return {
    page,
    pageSize,
    status,
    overdue: overdue === 'true',
    search: search.trim(),
    sort,
    direction,
  };
}

module.exports = { parseNewOrder, parseOrderChange, parseListQuery, positiveInteger };
