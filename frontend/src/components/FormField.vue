<script setup>
import { computed, useId } from 'vue';

defineOptions({ inheritAttrs: false });
const props = defineProps({
  label: { type: String, required: true },
  error: { type: String, default: '' },
  /** Shows a list of choices instead of a text box: [{ value, label }] */
  options: { type: Array, default: null },
});
const model = defineModel({ type: [String, Number], default: '' });

const id = useId();
const errorId = computed(() => (props.error ? `${id}-error` : undefined));
const inputAttributes = computed(() => ({
  id,
  'aria-invalid': Boolean(props.error),
  'aria-describedby': errorId.value,
}));
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <select v-if="options" v-model="model" v-bind="{ ...$attrs, ...inputAttributes }">
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>
    <input v-else v-model="model" v-bind="{ ...$attrs, ...inputAttributes }" />
    <p v-if="error" :id="errorId" class="field-error">{{ error }}</p>
  </div>
</template>
