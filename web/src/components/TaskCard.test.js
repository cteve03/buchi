import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TaskCard from './TaskCard.vue';

const NOW = new Date('2026-12-23T11:00:00.000Z');

function makeTask(overrides = {}) {
  return {
    id: 1,
    title: '实验三：进程调度实验报告',
    course_id: 2,
    course_name: '操作系统',
    type: 'experiment',
    due_at: NOW.toISOString(),
    note: '不要忘了附运行截图',
    status: 'TODO',
    completed_at: null,
    created_at: NOW.toISOString(),
    ...overrides,
  };
}

describe('TaskCard', () => {
  it('渲染标题、课程、类型、截止时间与备注', () => {
    const wrapper = mount(TaskCard, {
      props: { task: makeTask(), now: NOW },
    });
    expect(wrapper.text()).toContain('实验三：进程调度实验报告');
    expect(wrapper.text()).toContain('操作系统');
    expect(wrapper.text()).toContain('实验');
    expect(wrapper.text()).toContain('不要忘了附运行截图');
    expect(wrapper.find('.task-check').attributes('aria-label')).toContain('标记为完成');
  });

  it('逾期任务显示“已逾期 N 天”并加上逾期样式', () => {
    const task = makeTask({
      due_at: new Date(NOW.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    });
    const wrapper = mount(TaskCard, { props: { task, now: NOW } });
    expect(wrapper.text()).toContain('已逾期 2 天');
    expect(wrapper.classes()).toContain('is-overdue');
  });

  it('已完成任务显示“已完成”，并且不再标逾期', () => {
    const task = makeTask({
      status: 'DONE',
      completed_at: NOW.toISOString(),
      due_at: new Date(NOW.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    });
    const wrapper = mount(TaskCard, { props: { task, now: NOW } });
    expect(wrapper.find('.countdown-pill').text()).toBe('已完成');
    expect(wrapper.classes()).toContain('is-done');
    expect(wrapper.classes()).not.toContain('is-overdue');
    expect(wrapper.find('.task-check').attributes('aria-pressed')).toBe('true');
  });

  it('点击完成、编辑、删除按钮分别触发事件', async () => {
    const task = makeTask();
    const wrapper = mount(TaskCard, { props: { task, now: NOW } });

    await wrapper.find('.task-check').trigger('click');
    await wrapper.find('button[aria-label="编辑任务"]').trigger('click');
    await wrapper.find('button[aria-label="删除任务"]').trigger('click');

    expect(wrapper.emitted('toggle')).toHaveLength(1);
    expect(wrapper.emitted('toggle')[0][0]).toMatchObject({ id: 1 });
    expect(wrapper.emitted('edit')).toHaveLength(1);
    expect(wrapper.emitted('remove')).toHaveLength(1);
  });

  it('没有备注时不渲染备注段落；pending 时禁用完成按钮', () => {
    const wrapper = mount(TaskCard, {
      props: { task: makeTask({ note: '' }), now: NOW, pending: true },
    });
    expect(wrapper.find('.task-note').exists()).toBe(false);
    expect(wrapper.find('.task-check').attributes('disabled')).toBeDefined();
    expect(wrapper.classes()).toContain('is-pending');
  });
});
