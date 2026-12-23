<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import AppHeader from '../components/AppHeader.vue';
import AppIcon from '../components/AppIcon.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import CourseFormModal from '../components/CourseFormModal.vue';
import EmptyState from '../components/EmptyState.vue';
import { api } from '../api.js';
import { toast } from '../stores/toast.js';

const courses = ref([]);
const loading = ref(true);
const error = ref('');

const modal = reactive({ open: false, course: null, saving: false, error: '' });
const confirm = reactive({ open: false, course: null, busy: false });

const confirmMessage = computed(() => {
  if (!confirm.course) return '';
  const count = confirm.course.task_count || 0;
  if (count > 0) {
    return `删除课程「${confirm.course.name}」后，其下 ${count} 项任务会变为未分类，不会被删除。确定继续吗？`;
  }
  return `确定删除课程「${confirm.course.name}」吗？`;
});

async function loadCourses() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api.get('/courses');
    courses.value = data.items;
  } catch (err) {
    if (err?.status === 401) return;
    error.value = err?.message || '加载课程失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  modal.course = null;
  modal.error = '';
  modal.open = true;
}

function openEdit(course) {
  modal.course = course;
  modal.error = '';
  modal.open = true;
}

function closeModal() {
  if (modal.saving) return;
  modal.open = false;
}

async function saveCourse(payload) {
  if (modal.saving) return;
  modal.saving = true;
  modal.error = '';
  try {
    if (modal.course) {
      const updated = await api.put(`/courses/${modal.course.id}`, payload);
      toast.success(`已保存课程「${updated.name}」`);
    } else {
      const created = await api.post('/courses', payload);
      toast.success(`已添加课程「${created.name}」`);
    }
    modal.open = false;
    await loadCourses();
  } catch (err) {
    if (err?.status === 401) {
      modal.open = false;
      return;
    }
    modal.error = err?.message || '保存失败，请稍后重试';
  } finally {
    modal.saving = false;
  }
}

function askDelete(course) {
  confirm.course = course;
  confirm.busy = false;
  confirm.open = true;
}

function closeConfirm() {
  if (confirm.busy) return;
  confirm.open = false;
}

async function confirmDelete() {
  if (!confirm.course || confirm.busy) return;
  confirm.busy = true;
  const name = confirm.course.name;
  const detached = confirm.course.task_count || 0;
  try {
    await api.delete(`/courses/${confirm.course.id}`);
    confirm.open = false;
    toast.success(
      detached > 0 ? `已删除课程「${name}」，${detached} 项任务已变为未分类` : `已删除课程「${name}」`
    );
    await loadCourses();
  } catch (err) {
    if (err?.status !== 401) toast.error(err?.message || '删除失败，请稍后重试');
  } finally {
    confirm.busy = false;
  }
}

onMounted(loadCourses);
</script>

<template>
  <div class="page">
    <AppHeader />
    <main class="container page-main">
      <div class="page-heading">
        <div>
          <RouterLink class="back-link" to="/">
            <AppIcon name="arrowLeft" :size="16" />
            返回任务清单
          </RouterLink>
          <p class="eyebrow">COURSES</p>
          <h1 class="page-title">课程管理</h1>
          <p class="page-sub">
            按课程归类任务，筛选时更快找到；删除课程不会删除任务，只会把它们变成“未分类”。
          </p>
        </div>
        <button class="btn btn-primary" type="button" @click="openCreate">
          <AppIcon name="plus" :size="18" />
          新增课程
        </button>
      </div>

      <div class="info-note">
        <AppIcon name="info" :size="17" />
        <span>课程名在同一个账号下不可重复。任务列表里的“按课程筛选”会用到这里维护的课程。</span>
      </div>

      <div v-if="error" class="state-panel error-panel" role="alert">
        <span class="state-icon"><AppIcon name="alert" :size="22" /></span>
        <div class="state-copy">
          <h3>课程加载失败</h3>
          <p>{{ error }}</p>
        </div>
        <button class="btn btn-ghost btn-sm" type="button" @click="loadCourses">重试</button>
      </div>

      <div v-else-if="loading" class="course-grid" aria-hidden="true">
        <div v-for="i in 3" :key="i" class="course-card course-skeleton">
          <span class="sk-line wide"></span>
          <span class="sk-line"></span>
          <span class="sk-line short"></span>
        </div>
      </div>

      <EmptyState
        v-else-if="courses.length === 0"
        title="还没有课程"
        description="先添加这学期在修的课程，再回任务清单把作业、实验和考试记到对应课程下。"
      >
        <button class="btn btn-primary" type="button" @click="openCreate">
          <AppIcon name="plus" :size="17" />
          新增课程
        </button>
      </EmptyState>

      <div v-else class="course-grid">
        <article v-for="course in courses" :key="course.id" class="course-card" :class="`tone-${course.id % 5}`">
          <div class="course-card-top">
            <span class="course-flag">
              <AppIcon name="book" :size="17" />
            </span>
            <div class="course-card-actions">
              <button class="icon-btn" type="button" title="编辑课程" aria-label="编辑课程" @click="openEdit(course)">
                <AppIcon name="edit" :size="16" />
              </button>
              <button class="icon-btn danger" type="button" title="删除课程" aria-label="删除课程" @click="askDelete(course)">
                <AppIcon name="trash" :size="16" />
              </button>
            </div>
          </div>

          <h2 class="course-name">{{ course.name }}</h2>
          <p class="course-info">
            <span v-if="course.teacher">{{ course.teacher }}</span>
            <span v-if="course.teacher && course.term" class="dot-sep">·</span>
            <span v-if="course.term">{{ course.term }}</span>
            <span v-if="!course.teacher && !course.term" class="muted">未填写教师与学期</span>
          </p>

          <div class="course-stats">
            <span><strong>{{ course.todo_count || 0 }}</strong> 项未完成</span>
            <span><strong>{{ course.task_count || 0 }}</strong> 项任务</span>
          </div>

          <div class="progress-track" aria-hidden="true">
            <span
              class="progress-bar"
              :style="{
                width: course.task_count
                  ? `${Math.round(((course.task_count - (course.todo_count || 0)) / course.task_count) * 100)}%`
                  : '0%',
              }"
            ></span>
          </div>

          <RouterLink
            class="course-link"
            :to="{ name: 'dashboard', query: { course: course.id } }"
          >
            查看该课程任务
            <AppIcon name="arrowRight" :size="16" />
          </RouterLink>
        </article>
      </div>
    </main>

    <CourseFormModal
      :open="modal.open"
      :course="modal.course"
      :saving="modal.saving"
      :error="modal.error"
      @close="closeModal"
      @submit="saveCourse"
      @clear-error="modal.error = ''"
    />

    <ConfirmDialog
      :open="confirm.open"
      title="删除课程"
      :message="confirmMessage"
      confirm-text="删除课程"
      :busy="confirm.busy"
      @close="closeConfirm"
      @confirm="confirmDelete"
    />
  </div>
</template>
