import { defineStore } from 'pinia';
import { reactive, ref } from 'vue';
import { useAuthStore } from './auth';

export const useOrdersStore = defineStore('orders', () => {
  const auth = useAuthStore();

  const orders = ref([]);
  const pagination = ref({ page: 1, pageSize: 10, total: 0, totalPages: 1 });
  const filters = reactive({ search: '', status: '', overdue: false, sort: 'priority', direction: 'desc' });
  const isLoading = ref(false);
  const loadError = ref('');
  const updatingIds = ref(new Set());

  let latestRequest = 0;

  async function load(page = pagination.value.page) {
    latestRequest += 1;
    const thisRequest = latestRequest;
    isLoading.value = true;
    loadError.value = '';

    const query = new URLSearchParams({ page, sort: filters.sort, direction: filters.direction });
    if (filters.search.trim()) query.set('search', filters.search.trim());
    if (filters.status) query.set('status', filters.status);
    if (filters.overdue) query.set('overdue', 'true');

    try {
      const result = await auth.request(`/orders?${query}`);
      if (thisRequest !== latestRequest) return; // a newer search has replaced this one
      orders.value = result.data;
      pagination.value = result.pagination;
    } catch (error) {
      if (thisRequest === latestRequest) loadError.value = error.message;
    } finally {
      if (thisRequest === latestRequest) isLoading.value = false;
    }
  }

  async function create(order) {
    const { data } = await auth.request('/orders', { method: 'POST', body: order });
    await load(1);
    return data;
  }

  /**
   * Changes one field, e.g. `{ status: 'On Hold', reason: 'No steel' }`. Sending the version
   * the user is looking at lets the API refuse the change if someone else got there first.
   */
  async function change({ id, version }, body) {
    updatingIds.value.add(id);
    try {
      const { data } = await auth.request(`/orders/${id}`, {
        method: 'PATCH',
        body: { ...body, version },
      });
      return data;
    } finally {
      // Reload on failure too: a conflict means the list on screen is out of date.
      if (auth.isSignedIn) await load();
      updatingIds.value.delete(id);
    }
  }

  async function loadActivity(id) {
    return (await auth.request(`/orders/${id}/activity`)).data;
  }

  return {
    orders,
    pagination,
    filters,
    isLoading,
    loadError,
    updatingIds,
    load,
    create,
    change,
    loadActivity,
  };
});
