export const TASK_TYPES = {
  homework: '作业',
  experiment: '实验',
  exam: '考试',
  other: '其他',
};

export const TASK_TYPE_LIST = Object.entries(TASK_TYPES).map(([value, label]) => ({
  value,
  label,
}));

export const VIEW_OPTIONS = [
  { value: 'todo', label: '未完成' },
  { value: 'today', label: '今日到期' },
  { value: 'week', label: '7 天内' },
  { value: 'done', label: '已完成' },
  { value: 'all', label: '全部' },
];

export const SORT_OPTIONS = [
  { value: 'due', label: '截止时间 从近到远' },
  { value: 'due_desc', label: '截止时间 从远到近' },
  { value: 'created', label: '最近创建' },
  { value: 'title', label: '标题 A-Z' },
];

export function typeLabel(value) {
  return TASK_TYPES[value] || '其他';
}
