<script setup>
import { onBeforeUnmount, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { RouterView } from 'vue-router';
import ToastHost from './components/ToastHost.vue';
import { useAuthStore } from './stores/auth.js';
import { toast } from './stores/toast.js';

const auth = useAuthStore();
const router = useRouter();

function onUnauthorized() {
  auth.clearSession();
  toast.error('登录已过期，请重新登录');
  if (router.currentRoute.value.name !== 'login') {
    router.replace({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
  }
}

onMounted(() => window.addEventListener('bcz:unauthorized', onUnauthorized));
onBeforeUnmount(() => window.removeEventListener('bcz:unauthorized', onUnauthorized));
</script>

<template>
  <RouterView />
  <ToastHost />
</template>
