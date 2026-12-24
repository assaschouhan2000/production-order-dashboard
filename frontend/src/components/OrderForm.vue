<script setup>
import { nextTick, reactive, ref } from 'vue';
import { formatOrderId, todayLocal } from '../format';
import { useOrdersStore } from '../stores/orders';
import FormField from './FormField.vue';

const emit = defineEmits(['created']);
const store = useOrdersStore();

const IMPORTANCE = ['Standard', 'Important', 'Key'].map((level) => ({ value: level, label: level }));
const emptyOrder = () => ({
  productName: '',
  quantity: '',
  dueDate: '',
  customerName: '',
  customerImportance: 'Standard',
  blocksOtherOrders: false,
});
const order = reactive(emptyOrder());
const errors = ref({});
const message = ref('');
const isSubmitting = ref(false);
const form = ref(null);

async function submit() {
  isSubmitting.value = true;
  errors.value = {};
  message.value = '';
  try {
    // The API owns the validation rules, so they can't drift apart from a copy kept here.
    const created = await store.create({ ...order });
    Object.assign(order, emptyOrder());
    emit('created', `${formatOrderId(created.id)} created.`);
  } catch (error) {
    errors.value = error.details ?? {};
    if (Object.keys(errors.value).length === 0) message.value = error.message;
    await nextTick();
    form.value?.querySelector('[aria-invalid="true"]')?.focus();
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="new-order-title">
    <h2 id="new-order-title">New order</h2>
    <form ref="form" class="order-form" novalidate @submit.prevent="submit">
      <FormField
        v-model="order.productName"
        label="Product name"
        maxlength="120"
        autocomplete="off"
        required
        :error="errors.productName"
      />
      <FormField
        v-model="order.quantity"
        label="Quantity"
        type="number"
        min="1"
        step="1"
        inputmode="numeric"
        required
        :error="errors.quantity"
      />
      <FormField
        v-model="order.dueDate"
        label="Due date"
        type="date"
        :min="todayLocal()"
        required
        :error="errors.dueDate"
      />
      <FormField
        v-model="order.customerName"
        label="Customer (optional)"
        maxlength="120"
        autocomplete="off"
        :error="errors.customerName"
      />
      <FormField
        v-model="order.customerImportance"
        label="Customer importance"
        :options="IMPORTANCE"
        :error="errors.customerImportance"
      />
      <label class="checkbox">
        <input v-model="order.blocksOtherOrders" type="checkbox" />
        Blocks other orders
      </label>
      <button class="button primary" type="submit" :disabled="isSubmitting">
        {{ isSubmitting ? 'Creating…' : 'Create order' }}
      </button>
    </form>
    <p v-if="message" class="alert" role="alert">{{ message }}</p>
  </section>
</template>
