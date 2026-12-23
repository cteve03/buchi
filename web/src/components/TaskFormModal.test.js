import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import TaskFormModal from './TaskFormModal.vue';

const globalStubs = { teleport: true };

let wrapper;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.classList.remove('modal-open');
});

function mountModal(props = {}) {
  wrapper = mount(TaskFormModal, {
    props: {
      open: true,
      task: null,
      courses: [{ id: 1, name: '数据结构' }],
      saving: false,
      error: '',
      ...props,
    },
    global: { stubs: globalStubs },
  });
  return wrapper;
}

describe('TaskFormModal', () => {
  it('新建时默认类型为作业，并带出默认截止时间', async () => {
    mountModal();
    await nextTick();
    expect(wrapper.find('#task-title').element.value).toBe('');
    expect(wrapper.find('#task-due').element.value).not.toBe('');
    expect(wrapper.find('.seg-btn.active').text()).toBe('作业');
  });

  it('编辑时回填任务字段', async () => {
    const task = {
      id: 7,
      title: '网络实验',
      type: 'experiment',
      course_id: 1,
      due_at: '2026-12-25T15:59:00.000Z',
      note: '抓包分析',
      status: 'TODO',
    };
    mountModal({ task });
    await nextTick();
    expect(wrapper.find('#task-title').element.value).toBe('网络实验');
    expect(wrapper.find('.seg-btn.active').text()).toBe('实验');
    expect(wrapper.find('#task-note').element.value).toBe('抓包分析');
    expect(wrapper.find('#task-course').element.value).toBe('1');
  });

  it('标题为空时阻止提交并显示错误', async () => {
    mountModal();
    await nextTick();
    await wrapper.find('form').trigger('submit.prevent');
    expect(wrapper.text()).toContain('请填写任务标题');
    expect(wrapper.emitted('submit')).toBeUndefined();
  });

  it('填写完整后提交，due_at 转换为 UTC ISO 字符串', async () => {
    mountModal();
    await nextTick();
    await wrapper.find('#task-title').setValue('  实验四  ');
    await wrapper.find('#task-course').setValue('1');
    await wrapper.find('#task-due').setValue('2026-12-25T23:59');
    await wrapper.find('#task-note').setValue('记得提交源码');
    await wrapper.find('.seg-btn:nth-child(2)').trigger('click');
    await wrapper.find('form').trigger('submit.prevent');

    const payload = wrapper.emitted('submit')?.[0]?.[0];
    expect(payload).toMatchObject({
      title: '实验四',
      course_id: 1,
      type: 'experiment',
      note: '记得提交源码',
    });
    expect(payload.due_at).toBe(new Date('2026-12-25T23:59').toISOString());
  });

  it('显示服务端错误并支持取消与清除错误事件', async () => {
    mountModal({ error: '标题最多 80 个字' });
    await nextTick();
    expect(wrapper.text()).toContain('标题最多 80 个字');

    await wrapper.find('#task-title').setValue('新内容');
    expect(wrapper.emitted('clear-error')).toBeTruthy();

    const cancel = wrapper.findAll('button').find((b) => b.text() === '取消');
    await cancel.trigger('click');
    expect(wrapper.emitted('close')).toBeTruthy();
  });
});
