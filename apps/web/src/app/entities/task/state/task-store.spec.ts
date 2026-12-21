// spec: specs/001-task-board/spec.md
// Updated test count
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { TaskStore } from './task-store';

describe('TaskStore', () => {
  let store: TaskStore;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    store = TestBed.inject(TaskStore);
    store.reset();
  });

  it('AC-1: starts with the seeded tasks', () => {
    expect(store.total()).toBe(3);
    expect(store.done()).toBe(1);
    expect(store.remaining()).toBe(2);
    expect(store.tasks()).toEqual([
      { id: 'seed-1', title: 'Описать спеку задачи', status: 'todo' },
      { id: 'seed-2', title: 'Согласовать спеку с командой', status: 'doing' },
      { id: 'seed-3', title: 'Настроить CI', status: 'done' },
    ]);
  });

  it('AC-2: adds a new task with non-empty title', () => {
    store.add('New Task');
    expect(store.total()).toBe(4);
    expect(store.tasks().some((t) => t.title === 'New Task')).toBe(true);
  });

  it('AC-3: does not add a task with only spaces', () => {
    store.add('   ');
    expect(store.total()).toBe(3);
  });

  it('AC-4: moves task to "doing" and then to "done"', () => {
    const task = store.tasks().find((t) => t.status === 'todo')!;
    store.setStatus(task.id, 'doing');
    expect(store.tasks().find((t) => t.id === task.id)?.status).toBe('doing');

    store.setStatus(task.id, 'done');
    expect(store.tasks().find((t) => t.id === task.id)?.status).toBe('done');
  });

  it('AC-5: removes a specific task', () => {
    const task = store.tasks()[0];
    store.remove(task.id);
    expect(store.total()).toBe(2);
    expect(store.tasks().find((t) => t.id === task.id)).toBeUndefined();
  });

  it('AC-6: resets tasks to seeded state', () => {
    store.add('New Task');
    store.reset();
    expect(store.total()).toBe(3);
    expect(store.tasks().some((t) => t.title === 'New Task')).toBe(false);
  });
});
