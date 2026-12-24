const { priorityScore, priorityLevel } = require('../src/orders/priority');

const TODAY = '2027-01-10';
const order = (overrides) => ({
  quantity: 500,
  dueDate: '2027-01-20',
  status: 'Pending',
  ...overrides,
});

describe('priorityScore', () => {
  test('a closer due date scores higher', () => {
    const soon = priorityScore(order({ dueDate: '2027-01-12' }), TODAY);
    const later = priorityScore(order({ dueDate: '2027-01-25' }), TODAY);
    expect(soon).toBeGreaterThan(later);
  });

  test('a larger quantity scores higher', () => {
    const large = priorityScore(order({ quantity: 900 }), TODAY);
    const small = priorityScore(order({ quantity: 100 }), TODAY);
    expect(large).toBeGreaterThan(small);
  });

  test('stays between 0 and 100 at the extremes', () => {
    expect(priorityScore(order({ quantity: 1e6, dueDate: '2026-01-01' }), TODAY)).toBe(100);
    expect(priorityScore(order({ quantity: 1, dueDate: '2030-01-01' }), TODAY)).toBe(0);
  });

  test('a completed order has no priority', () => {
    expect(priorityScore(order({ status: 'Completed' }), TODAY)).toBe(0);
  });

  test.each([
    [70, 'High'],
    [69, 'Medium'],
    [40, 'Medium'],
    [39, 'Low'],
  ])('a score of %i is %s', (score, level) => {
    expect(priorityLevel(score)).toBe(level);
  });
});
