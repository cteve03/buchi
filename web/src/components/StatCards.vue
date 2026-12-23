<script setup>
import AppIcon from './AppIcon.vue';

const props = defineProps({
  stats: { type: Object, required: true },
  activeView: { type: String, default: '' },
  loading: { type: Boolean, default: false },
});
const emit = defineEmits(['select']);

const cards = [
  { view: 'todo', label: '未完成', key: 'todo', icon: 'inbox', tone: 'ink', hint: '所有待办（含逾期）' },
  { view: 'overdue', label: '已逾期', key: 'overdue', icon: 'alert', tone: 'danger', hint: '已过截止时间、还没交' },
  { view: 'today', label: '今日到期', key: 'today', icon: 'clock', tone: 'amber', hint: '今天内截止的待办' },
  { view: 'week', label: '7 天内', key: 'week', icon: 'calendar', tone: 'teal', hint: '今天起 7 天内截止的待办' },
];
</script>

<template>
  <section class="stat-grid" aria-label="任务概览">
    <button
      v-for="card in cards"
      :key="card.view"
      type="button"
      class="stat-card"
      :class="[`stat-${card.tone}`, { active: props.activeView === card.view }]"
      :aria-pressed="props.activeView === card.view"
      :title="card.hint"
      @click="emit('select', card.view)"
    >
      <span class="stat-icon"><AppIcon :name="card.icon" :size="19" /></span>
      <span class="stat-text">
        <span class="stat-label">{{ card.label }}</span>
        <span class="stat-value">{{ loading ? '—' : stats[card.key] ?? 0 }}</span>
      </span>
    </button>
  </section>
</template>
