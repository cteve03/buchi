import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from './stores/auth.js';
import LoginView from './views/LoginView.vue';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { guest: true, title: '登录 / 注册' },
  },
  {
    path: '/',
    name: 'dashboard',
    component: () => import('./views/DashboardView.vue'),
    meta: { requiresAuth: true, title: '我的截止清单' },
  },
  {
    path: '/courses',
    name: 'courses',
    component: () => import('./views/CoursesView.vue'),
    meta: { requiresAuth: true, title: '课程管理' },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    return { top: 0 };
  },
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  await auth.ready();

  if (to.meta.requiresAuth && !auth.state.token) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  if (to.meta.guest && auth.state.token) {
    return { name: 'dashboard' };
  }
  return true;
});

router.afterEach((to) => {
  const base = '不迟交';
  document.title = to.meta.title ? `${to.meta.title} · ${base}` : base;
});

export default router;
