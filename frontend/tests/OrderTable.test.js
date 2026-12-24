import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';
import OrderTable from '../src/components/OrderTable.vue';
import { CLOSED, makeOrder } from './orders.fixture';

const mountTable = (...orders) =>
  mount(OrderTable, { props: { orders, sort: 'priority', direction: 'desc' } });

describe('OrderTable', () => {
  test('shows every order with its details', () => {
    const rows = mountTable(makeOrder(), makeOrder({ id: 15 })).findAll('tbody tr');

    expect(rows).toHaveLength(2);
    const details = ['PO-00014', 'Steel pipe', 'Borneo Pumps', '1,500', 'Pending', '20 Jan 2099'];
    for (const text of details) expect(rows[0].text()).toContain(text);
  });

  test('asks to start a pending order', async () => {
    const order = makeOrder();
    const table = mountTable(order);
    await table.get('button[aria-label="Start: PO-00014, Steel pipe"]').trigger('click');
    expect(table.emitted('change-status')).toEqual([[order, 'In Progress']]);
  });

  test('a cancelled order can only be opened', () => {
    const table = mountTable(makeOrder({ status: 'Cancelled', allowed: CLOSED }));
    expect(table.findAll('tbody button').map((button) => button.text())).toEqual(['Details']);
  });

  test('says how late an order is', () => {
    expect(mountTable(makeOrder({ daysOverdue: 1 })).text()).toContain('1 day late');
    expect(mountTable(makeOrder({ daysOverdue: 9 })).text()).toContain('9 days late');
  });

  test('tells assistive technology which column is sorted', () => {
    expect(mountTable().get('[aria-sort="descending"]').text()).toContain('Priority');
  });
});
