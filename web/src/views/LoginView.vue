<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppIcon from '../components/AppIcon.vue';
import { useAuthStore } from '../stores/auth.js';
import { toast } from '../stores/toast.js';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const mode = ref('login');
const username = ref('');
const password = ref('');
const confirmPassword = ref('');
const error = ref('');
const submitting = ref(false);

function switchMode(next) {
  if (mode.value === next) return;
  mode.value = next;
  error.value = '';
  confirmPassword.value = '';
}

function fillDemo() {
  mode.value = 'login';
  username.value = 'demo';
  password.value = 'demo1234';
  confirmPassword.value = '';
  error.value = '';
}

function safeRedirect() {
  const raw = route.query.redirect;
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/';
}

async function handleSubmit() {
  if (submitting.value) return;
  error.value = '';

  const name = username.value.trim();
  if (!name || !password.value) {
    error.value = '请填写用户名和密码';
    return;
  }
  if (mode.value === 'register') {
    if (password.value.length < 6) {
      error.value = '密码至少 6 位';
      return;
    }
    if (password.value !== confirmPassword.value) {
      error.value = '两次输入的密码不一致';
      return;
    }
  }

  submitting.value = true;
  try {
    const result =
      mode.value === 'login'
        ? await auth.login(name, password.value)
        : await auth.register(name, password.value);
    toast.success(
      mode.value === 'login'
        ? `欢迎回来，${result.user.username}`
        : '注册成功，开始记下第一项截止吧'
    );
    await router.replace(safeRedirect());
  } catch (err) {
    error.value = err?.message || '操作失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <section class="auth-showcase" aria-hidden="true">
      <div class="showcase-brand">
        <span class="brand-mark large"><span class="brand-mark-inner"></span></span>
        <div>
          <div class="showcase-name">不迟交</div>
          <div class="showcase-tag">作业与实验截止提醒</div>
        </div>
      </div>

      <h1 class="showcase-title">
        别再靠备忘录<br />
        和群消息记 DDL。
      </h1>
      <p class="showcase-text">
        把每一门课的作业、实验、考试截止时间放在同一个清单里，
        打开就能看到最近要交什么、还剩几天。
      </p>

      <div class="preview-stack">
        <div class="preview-card preview-overdue">
          <div class="preview-top">
            <span class="preview-course">操作系统</span>
            <span class="preview-pill danger">已逾期 1 天</span>
          </div>
          <div class="preview-title">实验三：进程调度实验报告</div>
          <div class="preview-meta">实验 · 12月22日 23:59</div>
        </div>
        <div class="preview-card">
          <div class="preview-top">
            <span class="preview-course">计算机网络</span>
            <span class="preview-pill">还有 2 天</span>
          </div>
          <div class="preview-title">实验：Wireshark 抓包分析</div>
          <div class="preview-meta">实验 · 12月25日 23:59</div>
        </div>
        <div class="preview-card preview-done">
          <div class="preview-top">
            <span class="preview-course">数据结构</span>
            <span class="preview-pill done">已完成</span>
          </div>
          <div class="preview-title">第 4 章作业</div>
          <div class="preview-meta">作业 · 12月19日 23:59</div>
        </div>
      </div>

      <ul class="showcase-points">
        <li><AppIcon name="check" :size="17" /> 一屏看全，按截止时间自动排序</li>
        <li><AppIcon name="check" :size="17" /> 倒计时提醒，逾期任务标红</li>
        <li><AppIcon name="check" :size="17" /> 按课程筛选、关键字搜索</li>
      </ul>

      <p class="showcase-foot">2026 年课程项目 · 只做“截止时间”这一件事</p>
    </section>

    <section class="auth-panel">
      <div class="auth-card">
        <div class="auth-mobile-brand">
          <span class="brand-mark"><span class="brand-mark-inner"></span></span>
          <span class="auth-mobile-name">不迟交</span>
        </div>

        <div class="auth-tabs" role="tablist" aria-label="登录或注册">
          <button
            type="button"
            class="auth-tab"
            :class="{ active: mode === 'login' }"
            role="tab"
            :aria-selected="mode === 'login'"
            @click="switchMode('login')"
          >
            登录
          </button>
          <button
            type="button"
            class="auth-tab"
            :class="{ active: mode === 'register' }"
            role="tab"
            :aria-selected="mode === 'register'"
            @click="switchMode('register')"
          >
            注册
          </button>
        </div>

        <h2 class="auth-title">{{ mode === 'login' ? '欢迎回来' : '创建一个账号' }}</h2>
        <p class="auth-lead">
          {{ mode === 'login' ? '登录后继续你的截止清单。' : '十秒钟注册，把散落的 DDL 收进一个清单。' }}
        </p>

        <form class="auth-form" novalidate @submit.prevent="handleSubmit">
          <div class="field">
            <label class="field-label" for="auth-username">用户名</label>
            <input
              id="auth-username"
              v-model="username"
              class="input"
              type="text"
              name="username"
              maxlength="20"
              autocomplete="username"
              placeholder="2-20 位字母、数字、下划线或汉字"
              @input="error = ''"
            />
          </div>

          <div class="field">
            <label class="field-label" for="auth-password">密码</label>
            <input
              id="auth-password"
              v-model="password"
              class="input"
              type="password"
              name="password"
              maxlength="64"
              :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
              placeholder="至少 6 位"
              @input="error = ''"
            />
          </div>

          <div v-if="mode === 'register'" class="field">
            <label class="field-label" for="auth-confirm">确认密码</label>
            <input
              id="auth-confirm"
              v-model="confirmPassword"
              class="input"
              type="password"
              name="confirm"
              maxlength="64"
              autocomplete="new-password"
              placeholder="再输入一次密码"
              @input="error = ''"
            />
          </div>

          <p v-if="error" class="form-alert" role="alert">
            <AppIcon name="alert" :size="16" />
            <span>{{ error }}</span>
          </p>

          <button class="btn btn-primary btn-block" type="submit" :disabled="submitting" :aria-busy="submitting">
            <AppIcon v-if="!submitting" :name="mode === 'login' ? 'arrowRight' : 'check'" :size="18" />
            {{ submitting ? '请稍候…' : mode === 'login' ? '登录' : '注册并开始' }}
          </button>
        </form>

        <div class="demo-box">
          <div class="demo-text">
            <strong>想先看看？</strong>
            <span>演示账号：demo / demo1234</span>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" @click="fillDemo">填入演示账号</button>
        </div>

        <p class="auth-footnote">
          这是课程项目，数据仅属于你的账号；请不要填写教务系统密码等敏感信息。
        </p>
      </div>
    </section>
  </div>
</template>
