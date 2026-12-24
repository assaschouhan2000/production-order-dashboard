<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { formatOrderId } from '../format';
import { useAuthStore } from '../stores/auth';
import { useOrdersStore } from '../stores/orders';
import OrderDetails from './OrderDetails.vue';
import OrderForm from './OrderForm.vue';
import OrderTable from './OrderTable.vue';

const SEARCH_DELAY_MS = 300;

const auth = useAuthStore();
const store = useOrdersStore();
const announcement = ref('');
const updateError = ref('');
const openOrder = ref(null);

onMounted(() => store.load(1));

let searchTimer;
watch(
  () => store.filters.search,
  () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => store.load(1), SEARCH_DELAY_MS);
  },
);
onBeforeUnmount(() => clearTimeout(searchTimer));

function sortBy(field) {
  const { filters } = store;
  if (filters.sort === field) filters.direction = filters.direction === 'asc' ? 'desc' : 'asc';
  else Object.assign(filters, { sort: field, direction: field === 'priority' ? 'desc' : 'asc' });
  store.load(1);
}

function statusMessage({ id, status, allowed }) {
  const message = `${formatOrderId(id)} is now ${status}.`;
  const { sort, direction, status: statusFilter, overdue } = store.filters;
  // Closed orders have no priority, so in the default view they jump to the last page.
  const movesToEnd = sort === 'priority' && direction === 'desc' && !statusFilter && !overdue;
  return !allowed.priority && movesToEnd
    ? `${message} ${status} orders are at the end of the list.`
    : message;
}

async function changeStatus(order, status) {
  updateError.value = '';
  try {
    announcement.value = statusMessage(await store.change(order, { status }));
  } catch (error) {
    updateError.value = error.message;
  }
}

function showChange(updated, isNewStatus) {
  openOrder.value = updated;
  announcement.value = isNewStatus
    ? statusMessage(updated)
    : `${formatOrderId(updated.id)} updated.`;
}

// If someone else changes the open order, show the reloaded version.
watch(
  () => store.orders,
  (orders) => {
    const latest = orders.find((order) => order.id === openOrder.value?.id);
    if (latest) openOrder.value = latest;
  },
);
</script>

<template>
  <header class="topbar">
    <h1>Production orders</h1>
    <button type="button" class="button" @click="auth.signOut()">Sign out</button>
  </header>

  <main class="dashboard">
    <OrderForm @created="announcement = $event" />

    <section class="panel" aria-labelledby="orders-title" :aria-busy="store.isLoading">
      <div class="list-header">
        <h2 id="orders-title">
          Orders <span class="muted">{{ store.pagination.total }}</span>
        </h2>
        <div class="filters">
          <div class="field">
            <label for="search">Search product or customer</label>
            <input id="search" v-model="store.filters.search" type="search" autocomplete="off" />
          </div>
          <div class="field">
            <label for="status-filter">Status</label>
            <select id="status-filter" v-model="store.filters.status" @change="store.load(1)">
              <option value="">All</option>
              <option>Pending</option>
              <option>In Progress</option>
              <option>On Hold</option>
              <option>Completed</option>
              <option>Cancelled</option>
            </select>
          </div>
          <label class="checkbox">
            <input v-model="store.filters.overdue" type="checkbox" @change="store.load(1)" />
            Overdue only
          </label>
        </div>
      </div>

      <p class="announcement" role="status">{{ announcement }}</p>
      <p v-if="updateError" class="alert" role="alert">{{ updateError }}</p>

      <div v-if="store.loadError" class="alert" role="alert">
        {{ store.loadError }}
        <button type="button" class="button small" @click="store.load()">Try again</button>
      </div>
      <OrderTable
        v-else-if="store.orders.length"
        :orders="store.orders"
        :sort="store.filters.sort"
        :direction="store.filters.direction"
        :updating-ids="store.updatingIds"
        @sort="sortBy"
        @change-status="changeStatus"
        @open="openOrder = $event"
      />
      <p v-else class="empty">
        {{
          store.isLoading
            ? 'Loading orders…'
            : store.filters.search || store.filters.status || store.filters.overdue
              ? 'No orders match these filters.'
              : 'No orders yet. Create the first one above.'
        }}
      </p>

      <nav v-if="store.pagination.totalPages > 1" class="pages" aria-label="Order pages">
        <button
          type="button"
          class="button"
          :disabled="store.pagination.page <= 1 || store.isLoading"
          @click="store.load(store.pagination.page - 1)"
        >
          Previous
        </button>
        <span>Page {{ store.pagination.page }} of {{ store.pagination.totalPages }}</span>
        <button
          type="button"
          class="button"
          :disabled="store.pagination.page >= store.pagination.totalPages || store.isLoading"
          @click="store.load(store.pagination.page + 1)"
        >
          Next
        </button>
      </nav>
    </section>
  </main>

  <OrderDetails
    v-if="openOrder"
    :order="openOrder"
    @changed="showChange"
    @close="openOrder = null"
  />
</template>
