<script setup>
import { computed, useId } from 'vue';

defineOptions({ inheritAttrs: false });
const props = defineProps({
  label: { type: String, required: true },
  error: { type: String, default: '' },
});
const model = defineModel({ type: [String, Number], default: '' });

const id = useId();
const errorId = computed(() => (props.error ? `${id}-error` : undefined));
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <input
      :id="id"
      v-model="model"
      v-bind="$attrs"
      :aria-invalid="Boolean(error)"
      :aria-describedby="errorId"
    />
    <p v-if="error" :id="errorId" class="field-error">{{ error }}</p>
  </div>
</template>
