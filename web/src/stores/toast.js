import { reactive } from 'vue';

let seq = 0;
export const toasts = reactive([]);

export function dismissToast(id) {
  const index = toasts.findIndex((t) => t.id === id);
  if (index >= 0) toasts.splice(index, 1);
}

export function pushToast(message, type = 'info', duration = 3400) {
  const id = ++seq;
  toasts.push({ id, message, type });
  if (duration > 0) {
    setTimeout(() => dismissToast(id), duration);
  }
  return id;
}

export const toast = {
  success: (message) => pushToast(message, 'success'),
  error: (message) => pushToast(message, 'error', 4800),
  info: (message) => pushToast(message, 'info'),
};
