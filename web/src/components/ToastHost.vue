<script setup>
import AppIcon from './AppIcon.vue';
import { dismissToast, toasts } from '../stores/toast.js';

const iconByType = {
  success: 'check',
  error: 'alert',
  info: 'info',
};
</script>

<template>
  <div class="toast-stack" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="`toast-${t.type}`" role="status">
        <span class="toast-icon"><AppIcon :name="iconByType[t.type] || 'info'" :size="17" /></span>
        <span class="toast-message">{{ t.message }}</span>
        <button class="toast-close" type="button" aria-label="关闭提示" @click="dismissToast(t.id)">
          <AppIcon name="close" :size="14" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
