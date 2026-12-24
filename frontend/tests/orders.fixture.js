/** An order as the API returns it. */
export const makeOrder = (overrides) => ({
  id: 14,
  productName: 'Steel pipe',
  customerName: 'Borneo Pumps',
  customerImportance: 'Key',
  blocksOtherOrders: false,
  quantity: 1500,
  status: 'Pending',
  priorityOverride: null,
  dueDate: '2099-01-20',
  daysOverdue: 0,
  version: 1,
  priority: { score: 72, level: 'High', isManual: false },
  allowed: {
    statuses: [
      { status: 'In Progress', needsReason: false },
      { status: 'On Hold', needsReason: true },
    ],
    quantity: true,
    priority: true,
  },
  ...overrides,
});

export const CLOSED = { statuses: [], quantity: false, priority: false };
