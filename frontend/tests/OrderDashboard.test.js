import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import OrderDashboard from '../src/components/OrderDashboard.vue';

const order = {
  id: 14,
  productName: 'Steel pipe',
  quantity: 500,
  status: 'In Progress',
  dueDate: '2099-01-20',
  priority: { score: 50, level: 'Medium' },
};
const listReply = {
  data: [order],
  pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
};

beforeEach(() => {
  sessionStorage.setItem('production-orders.token', 'token');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, { method }) => ({
      ok: true,
      status: 200,
      json: async () => (method === 'PATCH' ? { data: order } : listReply),
    })),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function clickAction(label) {
  const dashboard = mount(OrderDashboard, { global: { plugins: [createPinia()] } });
  await flushPromises();
  await dashboard.get(`button[aria-label="${label}: PO-00014, Steel pipe"]`).trigger('click');
  await flushPromises();
  return dashboard.get('[role="status"]').text();
}

test('says where a completed order goes', async () => {
  expect(await clickAction('Complete')).toBe(
    'PO-00014 is now Completed. Completed orders are at the end of the list.',
  );
});

test('keeps the message short for other status changes', async () => {
  expect(await clickAction('Back to pending')).toBe('PO-00014 is now Pending.');
});
