import { z } from 'zod';

export const TASK_TYPES = ['homework', 'experiment', 'exam', 'other'];
export const TASK_STATUSES = ['TODO', 'DONE'];
export const TASK_VIEWS = ['all', 'todo', 'today', 'week', 'done', 'overdue'];

const emptyToUndefined = (v) => (v === '' || v === undefined || v === null ? undefined : v);

const isoDateTime = z
  .string({ error: '截止时间不能为空' })
  .trim()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/,
    '截止时间需为 ISO 8601 格式，例如 2026-12-25T15:59:00.000Z'
  )
  .refine((v) => !Number.isNaN(Date.parse(v)), '截止时间不是合法日期')
  .transform((v) => new Date(v).toISOString());

export const registerSchema = z.object({
  username: z
    .string({ error: '用户名不能为空' })
    .trim()
    .min(2, '用户名需为 2-20 位字母、数字、下划线或汉字')
    .max(20, '用户名需为 2-20 位字母、数字、下划线或汉字')
    .regex(/^[\p{L}\p{N}_]+$/u, '用户名只能包含字母、数字、下划线或汉字'),
  password: z
    .string({ error: '密码不能为空' })
    .min(6, '密码至少 6 位')
    .max(64, '密码最多 64 位'),
});

export const loginSchema = z.object({
  username: z.string({ error: '用户名不能为空' }).trim().min(1, '用户名不能为空').max(20, '用户名不合法'),
  password: z.string({ error: '密码不能为空' }).min(1, '密码不能为空').max(64, '密码最多 64 位'),
});

export const courseInputSchema = z.object({
  name: z
    .string({ error: '课程名不能为空' })
    .trim()
    .min(1, '课程名不能为空')
    .max(40, '课程名最多 40 个字'),
  teacher: z.string({ error: '教师格式不正确' }).trim().max(40, '教师名最多 40 个字').optional().default(''),
  term: z.string({ error: '学期格式不正确' }).trim().max(20, '学期最多 20 个字').optional().default(''),
});

export const taskInputSchema = z.object({
  title: z
    .string({ error: '标题不能为空' })
    .trim()
    .min(1, '标题不能为空')
    .max(80, '标题最多 80 个字'),
  course_id: z
    .number({ error: '课程编号格式不正确' })
    .int('课程编号格式不正确')
    .positive('课程编号格式不正确')
    .nullable()
    .optional(),
  type: z
    .enum(TASK_TYPES, { error: '任务类型只能是 homework / experiment / exam / other' })
    .optional()
    .default('homework'),
  due_at: isoDateTime,
  note: z.string({ error: '备注格式不正确' }).trim().max(500, '备注最多 500 个字').optional().default(''),
});

export const completeSchema = z.object({
  completed: z.boolean({ error: 'completed 必须是布尔值' }).optional(),
});

const intParam = (min, max, fallback) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: '分页参数必须是数字' })
      .int('分页参数必须是整数')
      .min(min, `参数不能小于 ${min}`)
      .max(max, `参数不能大于 ${max}`)
      .default(fallback)
  );

export const listQuerySchema = z.object({
  view: z
    .enum(TASK_VIEWS, { error: 'view 只能是 all / todo / today / week / done / overdue' })
    .default('all'),
  status: z
    .enum(TASK_STATUSES, { error: 'status 只能是 TODO 或 DONE' })
    .optional(),
  course_id: z.preprocess(
    emptyToUndefined,
    z.coerce.number({ error: '课程编号格式不正确' }).int('课程编号格式不正确').positive('课程编号格式不正确').optional()
  ),
  q: z.preprocess(
    (v) => (v === undefined || v === null ? undefined : String(v)),
    z.string().trim().max(60, '搜索词最多 60 个字').optional()
  ),
  page: intParam(1, 100000, 1),
  size: intParam(1, 100, 20),
  sort: z.enum(['due', 'due_desc', 'created', 'title'], { error: 'sort 只能是 due / due_desc / created / title' }).default('due'),
});
