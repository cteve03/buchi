import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import StatCards from './StatCards.vue';

const stats = { todo: 8, overdue: 2, today: 2, week: 6, done: 1, total: 9 };

describe('StatCards', () => {
  it('显示四个概览数字', () => {
    const wrapper = mount(StatCards, { props: { stats, activeView: 'todo' } });
    const text = wrapper.text();
    expect(text).toContain('未完成');
    expect(text).toContain('已逾期');
    expect(text).toContain('今日到期');
    expect(text).toContain('7 天内');
    expect(wrapper.findAll('.stat-card')).toHaveLength(4);
    expect(wrapper.findAll('.stat-value').map((n) => n.text())).toEqual(['8', '2', '2', '6']);
  });

  it('当前激活的卡片带有 active 样式和 aria-pressed', () => {
    const wrapper = mount(StatCards, { props: { stats, activeView: 'overdue' } });
    const active = wrapper.findAll('.stat-card').filter((n) => n.classes().includes('active'));
    expect(active).toHaveLength(1);
    expect(active[0].attributes('aria-pressed')).toBe('true');
    expect(active[0].text()).toContain('已逾期');
  });

  it('点击卡片触发 select 事件', async () => {
    const wrapper = mount(StatCards, { props: { stats, activeView: 'todo' } });
    await wrapper.findAll('.stat-card')[2].trigger('click');
    expect(wrapper.emitted('select')[0]).toEqual(['today']);
  });

  it('loading 时显示占位符', () => {
    const wrapper = mount(StatCards, {
      props: { stats, activeView: 'todo', loading: true },
    });
    expect(wrapper.findAll('.stat-value').every((n) => n.text() === '—')).toBe(true);
  });
});
