<script setup>
defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
});
</script>

<template>
  <div class="empty-state">
    <svg class="empty-art" viewBox="0 0 170 130" aria-hidden="true">
      <rect x="30" y="20" width="110" height="92" rx="18" fill="#fffdf8" stroke="#d6c9b2" stroke-width="2" />
      <path d="M30 45h110" stroke="#e6ddcc" stroke-width="2" />
      <path d="M48 32h8M114 32h8" stroke="#c2410c" stroke-width="4" stroke-linecap="round" />
      <circle cx="85" cy="78" r="25" fill="#fbe9df" />
      <path d="M85 64v15l9 6" fill="none" stroke="#c2410c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M62 103h46" stroke="#e6ddcc" stroke-width="2" stroke-linecap="round" />
      <circle cx="24" cy="94" r="3" fill="#e6ddcc" />
      <circle cx="148" cy="58" r="4" fill="#e6ddcc" />
      <circle cx="146" cy="104" r="2.5" fill="#e6ddcc" />
    </svg>
    <h3>{{ title }}</h3>
    <p v-if="description">{{ description }}</p>
    <div class="empty-actions">
      <slot />
    </div>
  </div>
</template>
