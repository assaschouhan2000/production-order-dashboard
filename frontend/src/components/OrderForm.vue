<script setup>
import { nextTick, reactive, ref } from 'vue';
import { formatOrderId, todayLocal } from '../format';
import { useOrdersStore } from '../stores/orders';
import FormField from './FormField.vue';

const emit = defineEmits(['created']);
const store = useOrdersStore();

const emptyOrder = () => ({ productName: '', quantity: '', dueDate: '' });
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
      <button class="button primary" type="submit" :disabled="isSubmitting">
        {{ isSubmitting ? 'Creating…' : 'Create order' }}
      </button>
    </form>
    <p v-if="message" class="alert" role="alert">{{ message }}</p>
  </section>
</template>
