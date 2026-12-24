const { createOrderService } = require('../src/orders/orderService');

const TODAY = '2027-01-10';
const order = { id: 1, productName: 'Shaft', quantity: 10, status: 'Pending', dueDate: TODAY };

function serviceWith(repository) {
  return createOrderService({ repository, getToday: () => TODAY });
}

describe('changeStatus', () => {
  test('moves an order to an allowed status', () => {
    const updateStatus = jest.fn(() => ({ ...order, status: 'In Progress' }));
    const service = serviceWith({ findById: () => order, updateStatus });

    expect(service.changeStatus(1, 'In Progress').status).toBe('In Progress');
    expect(updateStatus).toHaveBeenCalledWith(1, 'Pending', 'In Progress');
  });

  test('repeating the same update succeeds without writing again', () => {
    const updateStatus = jest.fn();
    const service = serviceWith({ findById: () => order, updateStatus });

    expect(service.changeStatus(1, 'Pending').status).toBe('Pending');
    expect(updateStatus).not.toHaveBeenCalled();
  });

  test('reports a conflict when another user changed the order first', () => {
    const service = serviceWith({ findById: () => order, updateStatus: () => undefined });

    expect(() => service.changeStatus(1, 'In Progress')).toThrow(/Someone else/);
  });
});
