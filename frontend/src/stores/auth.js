import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { apiRequest } from '../api/client';

const STORAGE_KEY = 'production-orders.token';

export const useAuthStore = defineStore('auth', () => {
  // sessionStorage: a page refresh keeps you signed in, closing the tab signs you out.
  const token = ref(sessionStorage.getItem(STORAGE_KEY));
  const notice = ref('');
  const isSignedIn = computed(() => Boolean(token.value));

  async function signIn(credentials) {
    const { data } = await apiRequest('/auth/login', { method: 'POST', body: credentials });
    token.value = data.token;
    notice.value = '';
    sessionStorage.setItem(STORAGE_KEY, data.token);
  }

  function signOut(message = '') {
    token.value = null;
    notice.value = message;
    sessionStorage.removeItem(STORAGE_KEY);
  }

  /** Calls the API as the signed-in user, and signs out if the session has ended. */
  async function request(path, options) {
    try {
      return await apiRequest(path, { ...options, token: token.value });
    } catch (error) {
      if (error.status === 401) signOut(error.message);
      throw error;
    }
  }

  return { isSignedIn, notice, signIn, signOut, request };
});
