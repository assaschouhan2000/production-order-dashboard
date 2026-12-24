const { daysOverdue, priorityLevel, priorityScore } = require('../src/orders/priority');

const TODAY = '2027-01-10';
const order = (overrides) => ({
  quantity: 100,
  dueDate: '2027-01-20',
  status: 'Pending',
  customerImportance: 'Standard',
  blocksOtherOrders: false,
  priorityOverride: null,
  ...overrides,
});
const score = (overrides) => priorityScore(order(overrides), TODAY);

describe('priorityScore', () => {
  test.each([
    ['a closer due date', { dueDate: '2027-01-12' }, { dueDate: '2027-01-25' }],
    ['a longer delay', { dueDate: '2027-01-01' }, { dueDate: '2027-01-09' }],
    ['a more important customer', { customerImportance: 'Key' }, { customerImportance: 'Important' }],
    ['blocking other orders', { blocksOtherOrders: true }, { blocksOtherOrders: false }],
    ['a larger quantity', { quantity: 900 }, { quantity: 100 }],
  ])('%s scores higher', (_name, higher, lower) => {
    expect(score(higher)).toBeGreaterThan(score(lower));
  });

  test('a late order does not automatically come first', () => {
    const late = score({ dueDate: '2027-01-08' });
    const smallButKey = score({ customerImportance: 'Key', quantity: 5, dueDate: '2027-01-12' });
    expect(smallButKey).toBeGreaterThan(late);
  });

  test('a small order that blocks others beats a large order with plenty of time', () => {
    const blocking = score({ blocksOtherOrders: true, quantity: 5, dueDate: '2027-01-15' });
    const largeAndFlexible = score({ quantity: 5000, dueDate: '2027-02-05' });
    expect(blocking).toBeGreaterThan(largeAndFlexible);
  });

  test('stays between 0 and 100 at the extremes', () => {
    const everything = { customerImportance: 'Key', blocksOtherOrders: true, quantity: 1e6 };
    expect(score({ ...everything, dueDate: '2026-01-01' })).toBe(100);
    expect(score({ quantity: 1, dueDate: '2030-01-01' })).toBe(0);
  });

  test("a manager's choice replaces the calculated score", () => {
    expect(priorityLevel(score({ priorityOverride: 'High', dueDate: '2030-01-01' }))).toBe('High');
    expect(priorityLevel(score({ priorityOverride: 'Low', dueDate: '2026-01-01' }))).toBe('Low');
  });

  test.each(['Completed', 'Cancelled'])('a %s order has no priority', (status) => {
    expect(score({ status, priorityOverride: 'High' })).toBe(0);
  });

  test.each([
    [55, 'High'],
    [54, 'Medium'],
    [30, 'Medium'],
    [29, 'Low'],
  ])('a score of %i is %s', (value, level) => {
    expect(priorityLevel(value)).toBe(level);
  });
});

describe('daysOverdue', () => {
  test.each([
    ['2027-01-07', 'Pending', 3],
    ['2027-01-10', 'Pending', 0],
    ['2027-01-07', 'On Hold', 3],
    ['2027-01-07', 'Completed', 0],
  ])('an order due %s that is %s is %i days overdue', (dueDate, status, days) => {
    expect(daysOverdue(order({ dueDate, status }), TODAY)).toBe(days);
  });
});
