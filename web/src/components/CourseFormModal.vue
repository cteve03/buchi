<script setup>
import { reactive, watch } from 'vue';
import BaseModal from './BaseModal.vue';
import AppIcon from './AppIcon.vue';

const props = defineProps({
  open: { type: Boolean, default: false },
  course: { type: Object, default: null },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['close', 'submit', 'clear-error']);

const form = reactive({ name: '', teacher: '', term: '' });
const errors = reactive({ name: '', teacher: '', term: '' });

function fillForm() {
  errors.name = '';
  errors.teacher = '';
  errors.term = '';
  form.name = props.course?.name || '';
  form.teacher = props.course?.teacher || '';
  form.term = props.course?.term || '';
}

watch(
  () => props.open,
  (open) => {
    if (open) fillForm();
  },
  { immediate: true }
);
watch(
  () => props.course,
  () => {
    if (props.open) fillForm();
  }
);

function validate() {
  const name = form.name.trim();
  errors.name = !name ? '请填写课程名' : name.length > 40 ? '课程名最多 40 个字' : '';
  errors.teacher = form.teacher.trim().length > 40 ? '教师名最多 40 个字' : '';
  errors.term = form.term.trim().length > 20 ? '学期最多 20 个字' : '';
  return !errors.name && !errors.teacher && !errors.term;
}

function submit() {
  if (props.saving) return;
  if (!validate()) return;
  emit('submit', {
    name: form.name.trim(),
    teacher: form.teacher.trim(),
    term: form.term.trim(),
  });
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="course ? '编辑课程' : '新增课程'"
    :subtitle="course ? '修改课程名称、教师或学期。' : '按课程归类任务，找起来更快。'"
    size="sm"
    @close="emit('close')"
  >
    <form class="modal-form" novalidate @submit.prevent="submit">
      <div class="field">
        <label class="field-label" for="course-name">课程名</label>
        <input
          id="course-name"
          v-model="form.name"
          class="input"
          :class="{ invalid: errors.name }"
          type="text"
          maxlength="40"
          placeholder="例如：数据结构"
          autocomplete="off"
          data-autofocus
          @input="emit('clear-error')"
        />
        <p v-if="errors.name" class="field-error">{{ errors.name }}</p>
      </div>

      <div class="field-row">
        <div class="field">
          <label class="field-label" for="course-teacher">教师</label>
          <input
            id="course-teacher"
            v-model="form.teacher"
            class="input"
            type="text"
            maxlength="40"
            placeholder="选填"
            autocomplete="off"
            @input="emit('clear-error')"
          />
        </div>
        <div class="field">
          <label class="field-label" for="course-term">学期</label>
          <input
            id="course-term"
            v-model="form.term"
            class="input"
            type="text"
            maxlength="20"
            placeholder="例如：2026 秋"
            autocomplete="off"
            @input="emit('clear-error')"
          />
        </div>
      </div>

      <p v-if="error" class="form-alert" role="alert">
        <AppIcon name="alert" :size="16" /> {{ error }}
      </p>

      <div class="modal-actions">
        <button class="btn btn-ghost" type="button" :disabled="saving" @click="emit('close')">取消</button>
        <button class="btn btn-primary" type="submit" :disabled="saving" :aria-busy="saving">
          <AppIcon v-if="!saving" name="check" :size="17" />
          {{ saving ? '保存中…' : course ? '保存修改' : '添加课程' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>
