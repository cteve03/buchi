<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppIcon from '../components/AppIcon.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import EmptyState from '../components/EmptyState.vue';
import StatCards from '../components/StatCards.vue';
import TaskCard from '../components/TaskCard.vue';
import TaskFormModal from '../components/TaskFormModal.vue';
import { api } from '../api.js';
import { useAuthStore } from '../stores/auth.js';
import { toast } from '../stores/toast.js';
import { SORT_OPTIONS, VIEW_OPTIONS } from '../utils/labels.js';
import {
  formatHeaderDate,
  greeting,
  safeTask,
} from '../utils/time.js';

const auth = useAuthStore();
const route = useRoute();

const firstQueryValue = (value) => (Array.isArray(value) ? value[0] : value);
const queryCourse = firstQueryValue(route.query.course);
const queryView = firstQueryValue(route.query.view);
const initialCourse =
  typeof queryCourse === 'string' && /^\d+$/.test(queryCourse) ? queryCourse : '';
const initialView = VIEW_OPTIONS.some((v) => v.value === queryView) ? queryView : 'todo';

const filters = reactive({
  view: initialView,
  q: '',
  course_id: initialCourse,
  sort: 'due',
  page: 1,
  size: 10,
});

const tasks = ref([]);
const courses = ref([]);
const stats = reactive({ total: 0, todo: 0, done: 0, overdue: 0, today: 0, week: 0 });
const loading = ref(true);
const statsLoading = ref(true);
const error = ref('');
const total = ref(0);
const totalPages = ref(0);
const now = ref(new Date());
const pendingIds = reactive(new Set());

const taskModal = reactive({ open: false, task: null, saving: false, error: '' });
const confirm = reactive({ open: false, task: null, busy: false });

let seq = 0;
let searchTimer = null;
let ticker = null;
let tickCount = 0;

const headerDate = computed(() => formatHeaderDate(now.value));
const greetingText = computed(() => greeting(now.value));

const statsLoadingState = statsLoading;
const summarySentence = computed(() => {
  if (statsLoading.value) return '正在整理你的截止清单……';
  if (stats.overdue > 0) return `有 ${stats.overdue} 项已经逾期，先处理它们。`;
  if (stats.today > 0) return `今天还有 ${stats.today} 项要交，抓紧时间。`;
  if (stats.todo > 0) return `还有 ${stats.todo} 项没交，最近一项已经排在清单最前面。`;
  return '没有待办任务。给自己放个假，或者提前记下下一项截止。';
});

const viewCounts = computed(() => ({
  todo: stats.todo,
  today: stats.today,
  week: stats.week,
  done: stats.done,
  all: stats.total,
}));

const currentViewLabel = computed(
  () => VIEW_OPTIONS.find((v) => v.value === filters.view)?.label || '全部'
);

const viewHint = computed(() => {
  switch (filters.view) {
    case 'todo':
      return '所有还没交的任务，含已逾期';
    case 'overdue':
      return '已过截止时间、还没交的任务';
    case 'today':
      return '今天 00:00–23:59 截止的任务';
    case 'week':
      return '今天起 7 天内截止的任务';
    case 'done':
      return '已经完成的任务';
    default:
      return '全部任务';
  }
});

const hasFilters = computed(
  () => Boolean(filters.q.trim() || filters.course_id || filters.view !== 'todo' || filters.sort !== 'due')
);

const emptyTitle = computed(() => {
  if (filters.q.trim() || filters.course_id) return '没有符合条件的任务';
  if (filters.view === 'overdue') return '没有逾期的任务，干得不错';
  if (filters.view === 'today') return '今天没有到期的任务';
  if (filters.view === 'week') return '未来 7 天很轻松';
  if (filters.view === 'done') return '还没有已完成的任务';
  if (filters.view === 'all') return '清单还是空的';
  return '还没有待办任务';
});

const emptyDescription = computed(() => {
  if (filters.q.trim() || filters.course_id) return '换个关键字或课程筛选试试，也可以清除筛选查看全部。';
  if (filters.view === 'todo') return '把第一项作业、实验或考试记下来，它会按截止时间自动排好。';
  if (filters.view === 'done') return '完成一项任务后，点左边的圆圈，它就会出现在这里。';
  if (filters.view === 'overdue') return '目前所有未完成任务都还在截止时间范围内。';
  return '换个视图看看，或者添加一项新的截止任务。';
});

const confirmMessage = computed(() =>
  confirm.task ? `确定删除「${confirm.task.title}」吗？删除后不可恢复。` : ''
);

async function loadTasks() {
  const mySeq = ++seq;
  loading.value = true;
  error.value = '';
  const query = new URLSearchParams({
    view: filters.view,
    page: String(filters.page),
    size: String(filters.size),
    sort: filters.sort,
  });
  if (filters.q.trim()) query.set('q', filters.q.trim());
  if (filters.course_id) query.set('course_id', filters.course_id);

  try {
    const data = await api.get(`/tasks?${query.toString()}`);
    if (mySeq !== seq) return;

    if (data.total === 0 && filters.page > 1) {
      filters.page = 1;
      return;
    }
    if (data.total_pages > 0 && filters.page > data.total_pages) {
      filters.page = data.total_pages;
      return;
    }

    tasks.value = data.items.map(safeTask);
    total.value = data.total;
    totalPages.value = data.total_pages;
  } catch (err) {
    if (mySeq !== seq) return;
    if (err?.status === 401) return;
    error.value = err?.message || '加载任务失败，请稍后重试';
  } finally {
    if (mySeq === seq) loading.value = false;
  }
}

async function loadStats() {
  try {
    const data = await api.get('/stats/summary');
    Object.assign(stats, {
      total: data.total,
      todo: data.todo,
      done: data.done,
      overdue: data.overdue,
      today: data.today,
      week: data.week,
    });
  } catch (err) {
    if (err?.status !== 401) {
      // 概览卡片失败时不打断清单；清单区域会给出错误提示。
    }
  } finally {
    statsLoading.value = false;
  }
}

async function loadCourses() {
  try {
    const data = await api.get('/courses');
    courses.value = data.items;
  } catch (err) {
    if (err?.status !== 401) {
      courses.value = [];
    }
  }
}

async function reloadAll() {
  await Promise.all([loadTasks(), loadStats(), loadCourses()]);
}

function setView(view) {
  filters.view = view;
}

function resetFilters() {
  clearTimeout(searchTimer);
  filters.view = 'todo';
  filters.q = '';
  filters.course_id = '';
  filters.sort = 'due';
  if (filters.page !== 1) filters.page = 1;
  else loadTasks();
}

function openCreate() {
  taskModal.task = null;
  taskModal.error = '';
  taskModal.open = true;
}

function openEdit(task) {
  taskModal.task = task;
  taskModal.error = '';
  taskModal.open = true;
}

function closeTaskModal() {
  if (taskModal.saving) return;
  taskModal.open = false;
}

async function saveTask(payload) {
  if (taskModal.saving) return;
  taskModal.saving = true;
  taskModal.error = '';
  try {
    if (taskModal.task) {
      const updated = await api.put(`/tasks/${taskModal.task.id}`, payload);
      taskModal.open = false;
      toast.success(`已保存「${updated.title}」`);
      await Promise.all([loadTasks(), loadStats()]);
    } else {
      const created = await api.post('/tasks', payload);
      taskModal.open = false;
      toast.success(`已添加「${created.title}」`);
      clearTimeout(searchTimer);
      filters.view = 'todo';
      filters.q = '';
      filters.course_id = '';
      filters.sort = 'due';
      if (filters.page !== 1) filters.page = 1;
      await Promise.all([loadTasks(), loadStats()]);
    }
  } catch (err) {
    if (err?.status === 401) {
      taskModal.open = false;
      return;
    }
    taskModal.error = err?.message || '保存失败，请稍后重试';
  } finally {
    taskModal.saving = false;
  }
}

async function toggleDone(task) {
  if (pendingIds.has(task.id)) return;
  pendingIds.add(task.id);
  try {
    const updated = await api.patch(`/tasks/${task.id}/complete`, {
      completed: task.status !== 'DONE',
    });
    toast.success(
      updated.status === 'DONE'
        ? `已完成「${updated.title}」`
        : `已把「${updated.title}」恢复为待办`
    );
    await Promise.all([loadTasks(), loadStats()]);
  } catch (err) {
    if (err?.status !== 401) toast.error(err?.message || '操作失败，请稍后重试');
  } finally {
    pendingIds.delete(task.id);
  }
}

function askDelete(task) {
  confirm.task = task;
  confirm.busy = false;
  confirm.open = true;
}

function closeConfirm() {
  if (confirm.busy) return;
  confirm.open = false;
}

async function confirmDelete() {
  if (!confirm.task || confirm.busy) return;
  confirm.busy = true;
  const title = confirm.task.title;
  try {
    await api.delete(`/tasks/${confirm.task.id}`);
    confirm.open = false;
    toast.success(`已删除「${title}」`);
    await Promise.all([loadTasks(), loadStats()]);
  } catch (err) {
    if (err?.status !== 401) toast.error(err?.message || '删除失败，请稍后重试');
  } finally {
    confirm.busy = false;
  }
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') {
    now.value = new Date();
    loadStats();
  }
}

watch(
  () => [filters.view, filters.course_id, filters.sort],
  () => {
    if (filters.page !== 1) filters.page = 1;
    else loadTasks();
  }
);

watch(
  () => filters.page,
  () => loadTasks()
);

watch(
  () => filters.q,
  () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (filters.page !== 1) filters.page = 1;
      else loadTasks();
    }, 280);
  }
);

onMounted(async () => {
  await reloadAll();
  ticker = setInterval(() => {
    now.value = new Date();
    tickCount += 1;
    if (tickCount % 4 === 0) loadStats();
  }, 30000);
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onBeforeUnmount(() => {
  clearInterval(ticker);
  clearTimeout(searchTimer);
  document.removeEventListener('visibilitychange', onVisibilityChange);
});
</script>

<template>
  <div class="page">
    <AppHeader />
    <main class="container page-main">
      <section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">{{ headerDate }}</p>
          <h1 class="hero-title">{{ greetingText }}，{{ auth.displayName.value }}</h1>
          <p class="hero-sub">{{ summarySentence }}</p>
        </div>
        <button class="btn btn-primary hero-add" type="button" @click="openCreate">
          <AppIcon name="plus" :size="18" />
          新建任务
        </button>
      </section>

      <StatCards
        :stats="stats"
        :active-view="filters.view"
        :loading="statsLoadingState"
        @select="setView"
      />

      <section class="board" aria-label="任务清单">
        <div class="task-toolbar">
          <div class="view-tabs" role="group" aria-label="任务筛选">
            <button
              v-for="v in VIEW_OPTIONS"
              :key="v.value"
              type="button"
              class="tab-chip"
              :class="{ active: filters.view === v.value }"
              :aria-pressed="filters.view === v.value"
              @click="setView(v.value)"
            >
              {{ v.label }}
              <span class="tab-count">{{ viewCounts[v.value] }}</span>
            </button>
          </div>

          <div class="toolbar-tools">
            <div class="search-box">
              <AppIcon name="search" :size="16" />
              <input
                v-model="filters.q"
                class="search-input"
                type="search"
                maxlength="60"
                placeholder="搜索标题、备注或课程"
                aria-label="搜索任务"
              />
              <button
                v-if="filters.q"
                class="search-clear"
                type="button"
                aria-label="清除搜索"
                @click="filters.q = ''"
              >
                <AppIcon name="close" :size="14" />
              </button>
            </div>

            <select v-model="filters.course_id" class="input select compact" aria-label="按课程筛选">
              <option value="">全部课程</option>
              <option v-for="c in courses" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
            </select>

            <select v-model="filters.sort" class="input select compact" aria-label="排序方式">
              <option v-for="s in SORT_OPTIONS" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>

            <button v-if="hasFilters" class="btn btn-ghost btn-sm reset-btn" type="button" @click="resetFilters">
              重置筛选
            </button>
          </div>
        </div>

        <div class="list-head">
          <h2 class="list-title">
            {{ currentViewLabel }}
            <span class="list-count">共 {{ total }} 项</span>
          </h2>
          <p class="list-hint">{{ viewHint }}</p>
        </div>

        <div v-if="error" class="state-panel error-panel" role="alert">
          <span class="state-icon"><AppIcon name="alert" :size="22" /></span>
          <div class="state-copy">
            <h3>清单加载失败</h3>
            <p>{{ error }}</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" @click="reloadAll">重试</button>
        </div>

        <template v-else>
          <div v-if="loading && tasks.length === 0" class="task-list" aria-hidden="true">
            <div v-for="i in 4" :key="i" class="task-skeleton">
              <span class="sk-check"></span>
              <span class="sk-lines">
                <span class="sk-title"></span>
                <span class="sk-meta"></span>
              </span>
            </div>
          </div>

          <EmptyState
            v-else-if="!loading && tasks.length === 0"
            :title="emptyTitle"
            :description="emptyDescription"
          >
            <button class="btn btn-primary" type="button" @click="openCreate">
              <AppIcon name="plus" :size="17" />
              新建任务
            </button>
            <button v-if="hasFilters" class="btn btn-ghost" type="button" @click="resetFilters">
              清除筛选
            </button>
          </EmptyState>

          <div v-else class="task-list" :class="{ 'is-loading': loading }" :aria-busy="loading">
            <TaskCard
              v-for="task in tasks"
              :key="task.id"
              :task="task"
              :now="now"
              :pending="pendingIds.has(task.id)"
              @toggle="toggleDone"
              @edit="openEdit"
              @remove="askDelete"
            />
          </div>
        </template>

        <nav v-if="totalPages > 1" class="pagination" aria-label="分页">
          <button
            class="btn btn-ghost btn-sm"
            type="button"
            :disabled="filters.page <= 1"
            @click="filters.page -= 1"
          >
            <AppIcon name="chevronLeft" :size="16" />
            上一页
          </button>
          <span class="page-info">第 {{ filters.page }} / {{ totalPages }} 页</span>
          <button
            class="btn btn-ghost btn-sm"
            type="button"
            :disabled="filters.page >= totalPages"
            @click="filters.page += 1"
          >
            下一页
            <AppIcon name="chevronRight" :size="16" />
          </button>
        </nav>
      </section>
    </main>

    <button class="fab" type="button" aria-label="新建任务" @click="openCreate">
      <AppIcon name="plus" :size="22" />
      <span>新建任务</span>
    </button>

    <TaskFormModal
      :open="taskModal.open"
      :task="taskModal.task"
      :courses="courses"
      :saving="taskModal.saving"
      :error="taskModal.error"
      @close="closeTaskModal"
      @submit="saveTask"
      @clear-error="taskModal.error = ''"
    />

    <ConfirmDialog
      :open="confirm.open"
      title="删除任务"
      :message="confirmMessage"
      confirm-text="删除"
      :busy="confirm.busy"
      @close="closeConfirm"
      @confirm="confirmDelete"
    />
  </div>
</template>
