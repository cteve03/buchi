<script setup>
import BaseModal from './BaseModal.vue';
import AppIcon from './AppIcon.vue';

defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '确认操作' },
  message: { type: String, default: '' },
  confirmText: { type: String, default: '确认' },
  busy: { type: Boolean, default: false },
  danger: { type: Boolean, default: true },
});
const emit = defineEmits(['close', 'confirm']);
</script>

<template>
  <BaseModal :open="open" :title="title" size="sm" @close="emit('close')">
    <div class="confirm-body">
      <span class="confirm-icon" :class="{ danger }">
        <AppIcon name="alert" :size="22" />
      </span>
      <p class="confirm-message">{{ message }}</p>
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" type="button" :disabled="busy" data-autofocus @click="emit('close')">
        取消
      </button>
      <button
        class="btn"
        :class="danger ? 'btn-danger' : 'btn-primary'"
        type="button"
        :disabled="busy"
        :aria-busy="busy"
        @click="emit('confirm')"
      >
        {{ busy ? '处理中…' : confirmText }}
      </button>
    </div>
  </BaseModal>
</template>
