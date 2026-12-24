import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import OrderDashboard from '../src/components/OrderDashboard.vue';
import { CLOSED, makeOrder } from './orders.fixture';

const reply = (body) => ({ ok: true, status: 200, json: async () => body });

/** Opens the dashboard with one order. `updated` is what the API returns for a change. */
async function openDashboard({ order, updated }) {
  fetch.mockImplementation(async (url, { method }) => {
    if (method === 'PATCH') return reply({ data: updated });
    if (url.endsWith('/activity')) return reply({ data: [] });
    return reply({
      data: [order],
      pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
    });
  });
  const dashboard = mount(OrderDashboard, {
    global: { plugins: [createPinia()] },
    attachTo: document.body,
  });
  await flushPromises();
  return dashboard;
}

const click = async (dashboard, label) => {
  await dashboard.get(`button[aria-label="${label}: PO-00014, Steel pipe"]`).trigger('click');
  await flushPromises();
};
const announcement = (dashboard) => dashboard.get('[role="status"]').text();

beforeEach(() => {
  sessionStorage.setItem('production-orders.token', 'token');
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

test('says where a completed order goes', async () => {
  const dashboard = await openDashboard({
    order: makeOrder({ status: 'In Progress' }),
    updated: makeOrder({ status: 'Completed', allowed: CLOSED }),
  });
  await click(dashboard, 'Complete');
  expect(announcement(dashboard)).toBe(
    'PO-00014 is now Completed. Completed orders are at the end of the list.',
  );
});

test('keeps the message short for other status changes', async () => {
  const dashboard = await openDashboard({
    order: makeOrder(),
    updated: makeOrder({ status: 'In Progress' }),
  });
  await click(dashboard, 'Start');
  expect(announcement(dashboard)).toBe('PO-00014 is now In Progress.');
});

test('puts an order on hold with a reason, based on the version on screen', async () => {
  const dashboard = await openDashboard({
    order: makeOrder({ version: 4 }),
    updated: makeOrder({ status: 'On Hold', version: 5 }),
  });
  await click(dashboard, 'Details');
  const field = (text) => {
    const label = dashboard.findAll('dialog label').find((item) => item.text() === text);
    return dashboard.get(`[id="${label.attributes('for')}"]`);
  };

  await field('Change this order').setValue('status:On Hold');
  await field('Reason').setValue('Waiting for steel');
  await dashboard.get('dialog form').trigger('submit');
  await flushPromises();

  const [, patch] = fetch.mock.calls.find(([, options]) => options.method === 'PATCH');
  expect(JSON.parse(patch.body)).toEqual({
    status: 'On Hold',
    reason: 'Waiting for steel',
    version: 4,
  });
  expect(announcement(dashboard)).toBe('PO-00014 is now On Hold.');
});
