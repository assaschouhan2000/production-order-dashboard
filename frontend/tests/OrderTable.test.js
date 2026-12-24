import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';
import OrderTable from '../src/components/OrderTable.vue';

const orders = [
  {
    id: 7,
    productName: 'Steel shaft',
    quantity: 1500,
    status: 'Pending',
    dueDate: '2099-01-20',
    priority: { score: 72, level: 'High' },
  },
  {
    id: 8,
    productName: 'Rubber seal',
    quantity: 20,
    status: 'Completed',
    dueDate: '2020-01-20',
    priority: { score: 0, level: 'Low' },
  },
];
const mountTable = () =>
  mount(OrderTable, { props: { orders, sort: 'priority', direction: 'desc' } });

describe('OrderTable', () => {
  test('shows every order with its details', () => {
    const rows = mountTable().findAll('tbody tr');

    expect(rows).toHaveLength(2);
    for (const text of ['PO-00007', 'Steel shaft', '1,500', 'Pending', '20 Jan 2099', 'High']) {
      expect(rows[0].text()).toContain(text);
    }
  });

  test('asks to start a pending order', async () => {
    const table = mountTable();
    await table.get('button[aria-label="Start: PO-00007, Steel shaft"]').trigger('click');
    expect(table.emitted('change-status')).toEqual([[orders[0], 'In Progress']]);
  });

  test('a completed order has no buttons and is never overdue', () => {
    const completed = mountTable().findAll('tbody tr')[1];
    expect(completed.find('button').exists()).toBe(false);
    expect(completed.text()).not.toContain('Overdue');
  });

  test('tells assistive technology which column is sorted', () => {
    const sorted = mountTable().get('[aria-sort="descending"]');
    expect(sorted.text()).toContain('Priority');
  });
});
