<script setup>
import { reactive, ref } from 'vue';
import { useAuthStore } from '../stores/auth';
import FormField from './FormField.vue';

const auth = useAuthStore();
const credentials = reactive({ username: '', password: '' });
const errors = ref({});
const message = ref('');
const isSubmitting = ref(false);

async function submit() {
  isSubmitting.value = true;
  errors.value = {};
  message.value = '';
  try {
    await auth.signIn(credentials);
  } catch (error) {
    errors.value = error.details ?? {};
    message.value = error.message;
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <main class="sign-in">
    <form class="panel" novalidate @submit.prevent="submit">
      <h1>Production orders</h1>
      <p class="muted">Sign in to see and update your plant's orders.</p>
      <p v-if="message || auth.notice" class="alert" role="alert">{{ message || auth.notice }}</p>
      <FormField
        v-model="credentials.username"
        label="Username"
        autocomplete="username"
        autocapitalize="none"
        :error="errors.username"
      />
      <FormField
        v-model="credentials.password"
        label="Password"
        type="password"
        autocomplete="current-password"
        :error="errors.password"
      />
      <button class="button primary" type="submit" :disabled="isSubmitting">
        {{ isSubmitting ? 'Signing in…' : 'Sign in' }}
      </button>
    </form>
  </main>
</template>
