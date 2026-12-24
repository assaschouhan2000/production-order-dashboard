<script setup>
import { formatDate, formatDays, formatOrderId, formatQuantity } from '../format';

const props = defineProps({
  orders: { type: Array, required: true },
  sort: { type: String, required: true },
  direction: { type: String, required: true },
  updatingIds: { type: Set, default: () => new Set() },
});
defineEmits(['sort', 'change-status', 'open']);

const COLUMNS = [
  { label: 'Order ID', sort: 'id' },
  { label: 'Product name' },
  { label: 'Quantity', sort: 'quantity', numeric: true },
  { label: 'Status' },
  { label: 'Due date', sort: 'dueDate' },
  { label: 'Priority', sort: 'priority' },
  { label: 'Update' },
];

/** The usual next step, which needs no reason. Everything else is in the order's own window. */
const NEXT_STEP = {
  Pending: { label: 'Start', status: 'In Progress' },
  'In Progress': { label: 'Complete', status: 'Completed' },
  'On Hold': { label: 'Resume', status: 'In Progress' },
};

const toClass = (text) => text.toLowerCase().replace(' ', '-');
const isClosed = (order) => !order.allowed.priority;
const describe = (order) => `${formatOrderId(order.id)}, ${order.productName}`;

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
        <td data-label="Product name">
          <span>
            {{ order.productName }}
            <span v-if="order.customerName" class="customer">
              {{ order.customerName }}
              <template v-if="order.customerImportance !== 'Standard'">
                ({{ order.customerImportance.toLowerCase() }} customer)
              </template>
            </span>
            <span v-if="order.blocksOtherOrders && !isClosed(order)" class="customer">
              Blocks other orders
            </span>
          </span>
        </td>
        <td data-label="Quantity" class="numeric">{{ formatQuantity(order.quantity) }}</td>
        <td data-label="Status">
          <span class="status" :class="toClass(order.status)">{{ order.status }}</span>
        </td>
        <td data-label="Due date">
          <span>
            {{ formatDate(order.dueDate) }}
            <strong
              v-if="order.daysOverdue"
              class="overdue"
              :class="{ serious: order.daysOverdue >= 7 }"
            >
              {{ formatDays(order.daysOverdue) }} late
            </strong>
          </span>
        </td>
        <td data-label="Priority">
          <span v-if="isClosed(order)" class="muted">None</span>
          <span v-else class="priority" :class="toClass(order.priority.level)">
            {{ order.priority.level }}
            <span class="muted">{{ order.priority.isManual ? 'manual' : order.priority.score }}</span>
          </span>
        </td>
        <td data-label="Update">
          <span class="actions">
            <button
              v-if="NEXT_STEP[order.status]"
              type="button"
              class="button small"
              :aria-label="`${NEXT_STEP[order.status].label}: ${describe(order)}`"
              :disabled="updatingIds.has(order.id)"
              @click="$emit('change-status', order, NEXT_STEP[order.status].status)"
            >
              {{ NEXT_STEP[order.status].label }}
            </button>
            <button
              type="button"
              class="button small quiet"
              :aria-label="`Details: ${describe(order)}`"
              @click="$emit('open', order)"
            >
              Details
            </button>
          </span>
        </td>
      </tr>
    </tbody>
  </table>
</template>
