const { ValidationError } = require('../shared/errors');
const { isCalendarDate } = require('../shared/dates');
const { STATUSES } = require('./orderStatus');

const MAX_PRODUCT_NAME = 120;
const MAX_QUANTITY = 1_000_000;
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 10;
const SORT_FIELDS = ['priority', 'dueDate', 'quantity', 'id'];

function throwIfAny(errors) {
  if (Object.keys(errors).length > 0) throw new ValidationError(errors);
}

function parseNewOrder(body, today) {
  const { productName, quantity, dueDate } = body ?? {};
  const name = typeof productName === 'string' ? productName.trim() : '';
  const errors = {};

  if (!name) errors.productName = 'Enter a product name.';
  else if (name.length > MAX_PRODUCT_NAME) {
    errors.productName = `Keep the product name to ${MAX_PRODUCT_NAME} characters or fewer.`;
  }

  if (!Number.isInteger(quantity) || quantity < 1) {
    errors.quantity = 'Quantity must be a whole number of 1 or more.';
  } else if (quantity > MAX_QUANTITY) {
    errors.quantity = `Quantity can't be more than ${MAX_QUANTITY.toLocaleString('en')}.`;
  }

  if (!isCalendarDate(dueDate)) errors.dueDate = 'Enter a valid due date.';
  else if (dueDate < today) errors.dueDate = "The due date can't be in the past.";

  throwIfAny(errors);
  return { productName: name, quantity, dueDate };
}

function parseStatusUpdate(body) {
  const status = body?.status;
  if (!STATUSES.includes(status)) {
    throw new ValidationError({ status: `Status must be one of: ${STATUSES.join(', ')}.` });
  }
  return status;
}

/** Reads a positive whole number from a query string or path. Returns null if it isn't one. */
function positiveInteger(value) {
  const number = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(number) && number > 0 ? number : null;
}

function parseListQuery(query) {
  const page = positiveInteger(query.page ?? '1');
  const pageSize = positiveInteger(query.pageSize ?? String(DEFAULT_PAGE_SIZE));
  const { status, search = '', sort = 'priority', direction = 'desc' } = query;
  const errors = {};

  if (!page) errors.page = 'Page must be a whole number of 1 or more.';
  if (!pageSize || pageSize > MAX_PAGE_SIZE) {
    errors.pageSize = `Page size must be between 1 and ${MAX_PAGE_SIZE}.`;
  }
  if (status !== undefined && !STATUSES.includes(status)) {
    errors.status = `Status must be one of: ${STATUSES.join(', ')}.`;
  }
  if (typeof search !== 'string') errors.search = 'Search must be text.';
  if (!SORT_FIELDS.includes(sort)) errors.sort = `Sort must be one of: ${SORT_FIELDS.join(', ')}.`;
  if (!['asc', 'desc'].includes(direction)) errors.direction = 'Direction must be asc or desc.';

  throwIfAny(errors);
  return { page, pageSize, status, search: search.trim(), sort, direction };
}

module.exports = { parseNewOrder, parseStatusUpdate, parseListQuery, positiveInteger };
