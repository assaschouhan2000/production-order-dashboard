const { createOrderService } = require('../src/orders/orderService');

const TODAY = '2027-01-10';
const order = {
  id: 1,
  quantity: 10,
  status: 'Pending',
  dueDate: TODAY,
  customerImportance: 'Standard',
  blocksOtherOrders: false,
  priorityOverride: null,
  version: 3,
};
const toInProgress = { field: 'status', value: 'In Progress', reason: '' };

function setUp({ updated } = {}) {
  const repository = { findById: () => order, update: jest.fn(() => updated) };
  return { repository, service: createOrderService({ repository, getToday: () => TODAY }) };
}

describe('changeOrder', () => {
  test('records who changed what, based on the version it read', () => {
    const { repository, service } = setUp({ updated: { ...order, status: 'In Progress' } });

    service.changeOrder(1, toInProgress, 'manager');

    expect(repository.update).toHaveBeenCalledWith({
      id: 1,
      version: 3,
      field: 'status',
      value: 'In Progress',
      activity: {
        change: 'status',
        oldValue: 'Pending',
        newValue: 'In Progress',
        reason: null,
        username: 'manager',
      },
    });
  });

  test('repeating the same update succeeds without writing again', () => {
    const { repository, service } = setUp();
    service.changeOrder(1, { ...toInProgress, value: 'Pending' }, 'manager');
    expect(repository.update).not.toHaveBeenCalled();
  });

  test('refuses a change based on an old version', () => {
    const { repository, service } = setUp();
    expect(() => service.changeOrder(1, { ...toInProgress, version: 2 }, 'manager')).toThrow(
      /Someone else/,
    );
    expect(repository.update).not.toHaveBeenCalled();
  });

  test('refuses a change when another one was saved a moment earlier', () => {
    const { service } = setUp({ updated: undefined });
    expect(() => service.changeOrder(1, toInProgress, 'manager')).toThrow(/Someone else/);
  });
});
