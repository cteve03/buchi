<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppIcon from './AppIcon.vue';
import { useAuthStore } from '../stores/auth.js';
import { toast } from '../stores/toast.js';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const initial = computed(() => (auth.displayName.value || '同').slice(0, 1).toUpperCase());

function logout() {
  auth.logout();
  toast.info('已退出登录，下次见。');
  router.push({ name: 'login' });
}
</script>

<template>
  <header class="site-header">
    <div class="container header-inner">
      <RouterLink to="/" class="brand" aria-label="不迟交 首页">
        <span class="brand-mark">
          <span class="brand-mark-inner"></span>
        </span>
        <span class="brand-text">
          <span class="brand-name">不迟交</span>
          <span class="brand-sub">交作业，别迟到</span>
        </span>
      </RouterLink>

      <nav class="main-nav" aria-label="主导航">
        <RouterLink
          to="/"
          class="nav-link"
          :class="{ active: route.name === 'dashboard' }"
          aria-current="page"
        >
          <AppIcon name="inbox" :size="17" />
          <span>任务清单</span>
        </RouterLink>
        <RouterLink
          to="/courses"
          class="nav-link"
          :class="{ active: route.name === 'courses' }"
        >
          <AppIcon name="book" :size="17" />
          <span>课程管理</span>
        </RouterLink>
      </nav>

      <div class="header-user">
        <span class="user-chip" :title="`当前账号：${auth.displayName.value}`">
          <span class="avatar">{{ initial }}</span>
          <span class="user-name">{{ auth.displayName.value }}</span>
        </span>
        <button class="icon-btn logout-btn" type="button" title="退出登录" aria-label="退出登录" @click="logout">
          <AppIcon name="logout" :size="18" />
        </button>
      </div>
    </div>
  </header>
</template>
