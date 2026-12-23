<script setup>
import { reactive, watch } from 'vue';
import { RouterLink } from 'vue-router';
import BaseModal from './BaseModal.vue';
import AppIcon from './AppIcon.vue';
import { TASK_TYPE_LIST } from '../utils/labels.js';
import { defaultDueInput, fromLocalInputValue, toLocalInputValue } from '../utils/time.js';

const props = defineProps({
  open: { type: Boolean, default: false },
  task: { type: Object, default: null },
  courses: { type: Array, default: () => [] },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['close', 'submit', 'clear-error']);

const form = reactive({
  title: '',
  course_id: '',
  type: 'homework',
  due_at: '',
  note: '',
});
const errors = reactive({ title: '', due_at: '', note: '' });

function clearErrors() {
  errors.title = '';
  errors.due_at = '';
  errors.note = '';
}

function fillForm() {
  clearErrors();
  const task = props.task;
  form.title = task?.title || '';
  form.course_id = task?.course_id != null ? String(task.course_id) : '';
  form.type = task?.type || 'homework';
  form.due_at = task ? toLocalInputValue(task.due_at) : defaultDueInput();
  form.note = task?.note || '';
}

watch(
  () => props.open,
  (open) => {
    if (open) fillForm();
  },
  { immediate: true }
);
watch(
  () => props.task,
  () => {
    if (props.open) fillForm();
  }
);

function validate() {
  const title = form.title.trim();
  errors.title = !title ? '请填写任务标题' : title.length > 80 ? '标题最多 80 个字' : '';
  errors.due_at = !form.due_at ? '请选择截止时间' : !fromLocalInputValue(form.due_at) ? '截止时间格式不正确' : '';
  errors.note = form.note.trim().length > 500 ? '备注最多 500 个字' : '';
  return !errors.title && !errors.due_at && !errors.note;
}

function submit() {
  if (props.saving) return;
  if (!validate()) return;
  emit('submit', {
    title: form.title.trim(),
    course_id: form.course_id === '' ? null : Number(form.course_id),
    type: form.type,
    due_at: fromLocalInputValue(form.due_at),
    note: form.note.trim(),
  });
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="task ? '编辑任务' : '新建任务'"
    :subtitle="task ? '把改动保存下来，倒计时会立刻更新。' : '先记下截止时间，剩下的交给倒计时。'"
    @close="emit('close')"
  >
    <form class="modal-form" novalidate @submit.prevent="submit">
      <div class="field">
        <label class="field-label" for="task-title">任务标题</label>
        <input
          id="task-title"
          v-model="form.title"
          class="input"
          :class="{ invalid: errors.title }"
          type="text"
          maxlength="80"
          placeholder="例如：实验三 进程调度实验报告"
          autocomplete="off"
          data-autofocus
          @input="emit('clear-error')"
        />
        <p v-if="errors.title" class="field-error">{{ errors.title }}</p>
      </div>

      <div class="field-row">
        <div class="field">
          <label class="field-label" for="task-course">所属课程</label>
          <select
            id="task-course"
            v-model="form.course_id"
            class="input select"
            @change="emit('clear-error')"
          >
            <option value="">未分类（不关联课程）</option>
            <option v-for="course in courses" :key="course.id" :value="String(course.id)">
              {{ course.name }}
            </option>
          </select>
        </div>

        <div class="field">
          <label class="field-label" for="task-due">截止时间</label>
          <input
            id="task-due"
            v-model="form.due_at"
            class="input"
            :class="{ invalid: errors.due_at }"
            type="datetime-local"
            @input="emit('clear-error')"
          />
          <p v-if="errors.due_at" class="field-error">{{ errors.due_at }}</p>
        </div>
      </div>

      <div class="field">
        <span class="field-label">任务类型</span>
        <div class="segmented" role="group" aria-label="任务类型">
          <button
            v-for="t in TASK_TYPE_LIST"
            :key="t.value"
            type="button"
            class="seg-btn"
            :class="{ active: form.type === t.value }"
            :aria-pressed="form.type === t.value"
            @click="form.type = t.value; emit('clear-error')"
          >
            {{ t.label }}
          </button>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="task-note">
          备注
          <span class="field-hint">{{ form.note.length }}/500</span>
        </label>
        <textarea
          id="task-note"
          v-model="form.note"
          class="input textarea"
          :class="{ invalid: errors.note }"
          rows="3"
          maxlength="500"
          placeholder="需要提交什么？在哪里交？有什么要注意的？"
          @input="emit('clear-error')"
        ></textarea>
        <p v-if="errors.note" class="field-error">{{ errors.note }}</p>
      </div>

      <p v-if="courses.length === 0" class="field-tip">
        还没有课程？可以先把任务记为未分类，或
        <RouterLink to="/courses" @click="emit('close')">去课程管理添加</RouterLink>。
      </p>

      <p v-if="error" class="form-alert" role="alert">
        <AppIcon name="alert" :size="16" /> {{ error }}
      </p>

      <div class="modal-actions">
        <button class="btn btn-ghost" type="button" :disabled="saving" @click="emit('close')">取消</button>
        <button class="btn btn-primary" type="submit" :disabled="saving" :aria-busy="saving">
          <AppIcon v-if="!saving" name="check" :size="17" />
          {{ saving ? '保存中…' : task ? '保存修改' : '添加任务' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>
