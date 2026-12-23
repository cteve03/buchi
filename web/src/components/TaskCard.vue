<script setup>
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';
import { countdownLabel, formatDue, isOverdue } from '../utils/time.js';
import { typeLabel } from '../utils/labels.js';

const props = defineProps({
  task: { type: Object, required: true },
  now: { type: Date, required: true },
  pending: { type: Boolean, default: false },
});
defineEmits(['toggle', 'edit', 'remove']);

const isDone = computed(() => props.task.status === 'DONE');
const overdue = computed(() => isOverdue(props.task, props.now));
const countdown = computed(() => countdownLabel(props.task, props.now));
const dueText = computed(() => formatDue(props.task.due_at, props.now));
const dueSoon = computed(() => {
  if (isDone.value) return false;
  const diff = new Date(props.task.due_at).getTime() - props.now.getTime();
  return diff >= 0 && diff <= 24 * 60 * 60 * 1000;
});

const pillClass = computed(() => {
  if (isDone.value) return 'pill-done';
  if (overdue.value) return 'pill-overdue';
  if (dueSoon.value) return 'pill-urgent';
  return 'pill-normal';
});

const courseTone = computed(() => {
  const id = Number(props.task.course_id || 0);
  return `tone-${id % 5}`;
});
</script>

<template>
  <article
    class="task-card"
    :class="{ 'is-overdue': overdue, 'is-done': isDone, 'is-pending': pending }"
  >
    <button
      class="task-check"
      type="button"
      :class="{ checked: isDone }"
      :aria-label="isDone ? `把「${task.title}」恢复为未完成` : `把「${task.title}」标记为完成`"
      :aria-pressed="isDone"
      :disabled="pending"
      @click="$emit('toggle', task)"
    >
      <AppIcon v-if="isDone" name="check" :size="16" :stroke-width="2.4" />
    </button>

    <div class="task-main">
      <div class="task-top">
        <h3 class="task-title">{{ task.title }}</h3>
        <span class="countdown-pill" :class="pillClass">
          <template v-if="isDone">已完成</template>
          <template v-else>{{ countdown }}</template>
        </span>
      </div>

      <div class="task-meta">
        <span v-if="task.course_name" class="meta-item course-item" :class="courseTone">
          <span class="course-dot"></span>
          {{ task.course_name }}
        </span>
        <span v-else class="meta-item course-item is-dark">
          <span class="course-dot"></span>
          未分类
        </span>
        <span class="type-badge" :class="`type-${task.type}`">{{ typeLabel(task.type) }}</span>
        <span class="meta-item due-item">
          <AppIcon name="clock" :size="14" />
          {{ dueText }}
        </span>
      </div>

      <p v-if="task.note" class="task-note">{{ task.note }}</p>
    </div>

    <div class="task-actions">
      <button class="icon-btn task-action" type="button" title="编辑任务" aria-label="编辑任务" @click="$emit('edit', task)">
        <AppIcon name="edit" :size="17" />
      </button>
      <button class="icon-btn task-action danger" type="button" title="删除任务" aria-label="删除任务" @click="$emit('remove', task)">
        <AppIcon name="trash" :size="17" />
      </button>
    </div>
  </article>
</template>
