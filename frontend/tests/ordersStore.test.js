import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useAuthStore } from '../src/stores/auth';
import { useOrdersStore } from '../src/stores/orders';

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
const page = (...names) => ({
  data: names.map((productName, id) => ({ id, productName })),
  pagination: { page: 1, pageSize: 10, total: names.length, totalPages: 1 },
});

beforeEach(() => {
  sessionStorage.setItem('production-orders.token', 'token');
  setActivePinia(createPinia());
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

test('a slow old search never replaces a newer one', async () => {
  let finishOld;
  fetch.mockReturnValueOnce(new Promise((resolve) => (finishOld = resolve)));
  fetch.mockResolvedValueOnce(reply(200, page('New')));
  const store = useOrdersStore();

  const oldLoad = store.load();
  await store.load();
  finishOld(reply(200, page('Old')));
  await oldLoad;

  expect(store.orders.map((order) => order.productName)).toEqual(['New']);
});

test('signs out when the session has ended', async () => {
  fetch.mockResolvedValue(reply(401, { error: { message: 'Please sign in again.' } }));

  await useOrdersStore().load();

  expect(useAuthStore().isSignedIn).toBe(false);
  expect(useAuthStore().notice).toBe('Please sign in again.');
});
