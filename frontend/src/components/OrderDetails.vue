<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { formatDate, formatDateTime, formatDays, formatOrderId, formatQuantity } from '../format';
import { useOrdersStore } from '../stores/orders';
import FormField from './FormField.vue';

const props = defineProps({ order: { type: Object, required: true } });
const emit = defineEmits(['close', 'changed']);
const store = useOrdersStore();

const STATUS_ACTIONS = {
  Pending: 'Move back to Pending',
  'In Progress': 'Start production',
  'On Hold': 'Put on hold',
  Completed: 'Mark as completed',
  Cancelled: 'Cancel this order',
};
const PRIORITIES = [
  { value: '', label: 'Automatic' },
  ...['High', 'Medium', 'Low'].map((level) => ({ value: level, label: level })),
];
const ACTIVITY_LABELS = {
  created: 'Order created',
  status: 'Status',
  quantity: 'Quantity',
  priority: 'Priority',
};

const dialog = ref(null);
const form = ref(null);
const activity = ref([]);
const activityError = ref('');
const errors = ref({});
const message = ref('');
const isSaving = ref(false);
const draft = reactive({ action: '', quantity: '', priority: '', reason: '' });

const statusLabel = (status) =>
  props.order.status === 'Completed' ? 'Reopen this order' : STATUS_ACTIONS[status];

/** What the API says may be done to this order right now. */
const actions = computed(() => {
  const { statuses, quantity, priority } = props.order.allowed;
  return [
    ...statuses.map(({ status, needsReason }) => ({
      value: `status:${status}`,
      label: statusLabel(status),
      needsReason,
      status,
    })),
    ...(quantity ? [{ value: 'quantity', label: 'Correct the quantity', needsReason: true }] : []),
    ...(priority ? [{ value: 'priority', label: 'Set the priority', needsReason: true }] : []),
  ];
});
const selected = computed(() => actions.value.find(({ value }) => value === draft.action));

function resetDraft() {
  Object.assign(draft, {
    action: '',
    quantity: props.order.quantity,
    priority: props.order.priorityOverride ?? '',
    reason: '',
  });
}

async function loadActivity() {
  activityError.value = '';
  try {
    activity.value = await store.loadActivity(props.order.id);
  } catch (error) {
    activityError.value = error.message;
  }
}

watch(() => props.order.version, () => {
  resetDraft();
  loadActivity();
});
onMounted(() => {
  resetDraft();
  loadActivity();
  dialog.value.showModal();
});

function requestBody() {
  if (draft.action === 'quantity') return { quantity: draft.quantity };
  if (draft.action === 'priority') return { priorityOverride: draft.priority || null };
  return { status: selected.value.status };
}

async function save() {
  const body = { ...requestBody(), reason: draft.reason };
  isSaving.value = true;
  errors.value = {};
  message.value = '';
  try {
    emit('changed', await store.change(props.order, body), 'status' in body);
  } catch (error) {
    errors.value = error.details ?? {};
    if (Object.keys(errors.value).length === 0) message.value = error.message;
    await nextTick();
    form.value?.querySelector('[aria-invalid="true"]')?.focus();
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <dialog ref="dialog" class="details" aria-labelledby="details-title" @close="emit('close')">
    <header>
      <h2 id="details-title">{{ formatOrderId(order.id) }}, {{ order.productName }}</h2>
      <button type="button" class="button small" @click="dialog.close()">Close</button>
    </header>

    <dl>
      <div><dt>Status</dt><dd>{{ order.status }}</dd></div>
      <div><dt>Quantity</dt><dd>{{ formatQuantity(order.quantity) }}</dd></div>
      <div>
        <dt>Due date</dt>
        <dd>
          {{ formatDate(order.dueDate) }}
          <strong v-if="order.daysOverdue" class="overdue">
            {{ formatDays(order.daysOverdue) }} late
          </strong>
        </dd>
      </div>
      <div>
        <dt>Customer</dt>
        <dd>{{ order.customerName || 'Not given' }} ({{ order.customerImportance }})</dd>
      </div>
    </dl>

    <form v-if="actions.length" ref="form" class="change-form" novalidate @submit.prevent="save">
      <FormField
        v-model="draft.action"
        label="Change this order"
        :options="[{ value: '', label: 'Choose a change' }, ...actions]"
      />
      <template v-if="selected">
        <FormField
          v-if="draft.action === 'quantity'"
          v-model="draft.quantity"
          label="New quantity"
          type="number"
          min="1"
          step="1"
          inputmode="numeric"
          :error="errors.quantity"
        />
        <FormField
          v-if="draft.action === 'priority'"
          v-model="draft.priority"
          label="New priority"
          :options="PRIORITIES"
          :error="errors.priorityOverride"
        />
        <FormField
          v-model="draft.reason"
          :label="selected.needsReason ? 'Reason' : 'Reason (optional)'"
          maxlength="300"
          autocomplete="off"
          :required="selected.needsReason"
          :error="errors.reason"
        />
        <button class="button primary" type="submit" :disabled="isSaving">
          {{ isSaving ? 'Saving…' : 'Save change' }}
        </button>
      </template>
      <p v-if="message" class="alert" role="alert">{{ message }}</p>
    </form>
    <p v-else class="muted">This order is cancelled, so it can't be changed.</p>

    <h3>Activity</h3>
    <p v-if="activityError" class="alert" role="alert">{{ activityError }}</p>
    <ol v-else class="activity">
      <li v-for="entry in activity" :key="entry.id">
        <strong>{{ ACTIVITY_LABELS[entry.change] }}</strong>
        <template v-if="entry.oldValue">: {{ entry.oldValue }} → {{ entry.newValue }}</template>
        <p v-if="entry.reason">{{ entry.reason }}</p>
        <p class="muted">{{ entry.username }}, {{ formatDateTime(entry.createdAt) }}</p>
      </li>
    </ol>
  </dialog>
</template>
