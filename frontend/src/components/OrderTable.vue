<script setup>
import { formatDate, formatOrderId, formatQuantity, todayLocal } from '../format';

const props = defineProps({
  orders: { type: Array, required: true },
  sort: { type: String, required: true },
  direction: { type: String, required: true },
  updatingIds: { type: Set, default: () => new Set() },
});
defineEmits(['sort', 'change-status']);

const COLUMNS = [
  { label: 'Order ID', sort: 'id' },
  { label: 'Product name' },
  { label: 'Quantity', sort: 'quantity', numeric: true },
  { label: 'Status' },
  { label: 'Due date', sort: 'dueDate' },
  { label: 'Priority', sort: 'priority' },
  { label: 'Update status' },
];

const ACTIONS = {
  Pending: [{ label: 'Start', status: 'In Progress' }],
  'In Progress': [
    { label: 'Complete', status: 'Completed' },
    { label: 'Back to pending', status: 'Pending' },
  ],
  Completed: [],
};

const toClass = (text) => text.toLowerCase().replace(' ', '-');
const isOverdue = (order) => order.status !== 'Completed' && order.dueDate < todayLocal();

function ariaSort(column) {
  if (!column.sort) return undefined;
  if (column.sort !== props.sort) return 'none';
  return props.direction === 'asc' ? 'ascending' : 'descending';
}
</script>

<template>
  <table class="orders">
    <caption class="visually-hidden">Production orders</caption>
    <thead>
      <tr>
        <th
          v-for="column in COLUMNS"
          :key="column.label"
          scope="col"
          :class="{ numeric: column.numeric }"
          :aria-sort="ariaSort(column)"
        >
          <button v-if="column.sort" type="button" class="sort" @click="$emit('sort', column.sort)">
            {{ column.label }}
            <span class="sort-arrow" aria-hidden="true">
              {{ column.sort === sort ? (direction === 'asc' ? '↑' : '↓') : '↕' }}
            </span>
          </button>
          <template v-else>{{ column.label }}</template>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="order in orders" :key="order.id">
        <th scope="row" data-label="Order ID">{{ formatOrderId(order.id) }}</th>
        <td data-label="Product name">{{ order.productName }}</td>
        <td data-label="Quantity" class="numeric">{{ formatQuantity(order.quantity) }}</td>
        <td data-label="Status">
          <span class="status" :class="toClass(order.status)">{{ order.status }}</span>
        </td>
        <td data-label="Due date">
          <span>
            {{ formatDate(order.dueDate) }}
            <strong v-if="isOverdue(order)" class="overdue">Overdue</strong>
          </span>
        </td>
        <td data-label="Priority">
          <span v-if="order.status === 'Completed'" class="muted">None</span>
          <span v-else class="priority" :class="toClass(order.priority.level)">
            {{ order.priority.level }} <span class="muted">{{ order.priority.score }}</span>
          </span>
        </td>
        <td data-label="Update status">
          <span class="actions">
            <button
              v-for="action in ACTIONS[order.status]"
              :key="action.status"
              type="button"
              class="button small"
              :aria-label="`${action.label}: ${formatOrderId(order.id)}, ${order.productName}`"
              :disabled="updatingIds.has(order.id)"
              @click="$emit('change-status', order, action.status)"
            >
              {{ action.label }}
            </button>
            <span v-if="order.status === 'Completed'" class="muted">Done</span>
          </span>
        </td>
      </tr>
    </tbody>
  </table>
</template>
