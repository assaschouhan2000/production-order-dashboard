<script setup>
import OrderDashboard from './components/OrderDashboard.vue';
import SignInForm from './components/SignInForm.vue';
import { useAuthStore } from './stores/auth';

const auth = useAuthStore();
</script>

<template>
  <OrderDashboard v-if="auth.isSignedIn" />
  <SignInForm v-else />
</template>
