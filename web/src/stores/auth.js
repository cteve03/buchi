import { computed, reactive } from 'vue';
import { api, TOKEN_KEY } from '../api.js';

const state = reactive({
  token: localStorage.getItem(TOKEN_KEY) || '',
  user: null,
  loading: true,
});

let readyPromise = null;

function setSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem(TOKEN_KEY, token);
}

function clearSession() {
  state.token = '';
  state.user = null;
  localStorage.removeItem(TOKEN_KEY);
}

async function ready() {
  if (!readyPromise) {
    readyPromise = (async () => {
      state.loading = true;
      if (state.token && !state.user) {
        try {
          state.user = await api.get('/auth/me');
        } catch (err) {
          if (err?.status === 401) clearSession();
        }
      }
      state.loading = false;
    })();
  }
  return readyPromise;
}

async function login(username, password) {
  const data = await api.post('/auth/login', { username, password });
  setSession(data.token, data.user);
  return data;
}

async function register(username, password) {
  const data = await api.post('/auth/register', { username, password });
  setSession(data.token, data.user);
  return data;
}

function logout() {
  clearSession();
}

const isLoggedIn = computed(() => Boolean(state.token));
const displayName = computed(() => state.user?.username || '同学');

export function useAuthStore() {
  return { state, isLoggedIn, displayName, ready, login, register, logout, clearSession };
}
