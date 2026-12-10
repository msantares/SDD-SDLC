import { TestBed } from '@angular/core/testing';

import { TaskStore } from './task-store';

describe('TaskStore', () => {
  let store: TaskStore;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    store = TestBed.inject(TaskStore);
  });

  it('starts with the seeded tasks', () => {
    expect(store.total()).toBe(3);
    expect(store.done()).toBe(1);
    expect(store.remaining()).toBe(2);
  });

  it('adds a trimmed task as todo', () => {
    store.add('  Написать тест  ');

    expect(store.total()).toBe(4);
    expect(store.tasks()[3]).toEqual({ id: 'task-1', title: 'Написать тест', status: 'todo' });
  });

  it('ignores an empty title', () => {
    store.add('   ');

    expect(store.total()).toBe(3);
  });

  it('updates the status of a single task', () => {
    store.setStatus('seed-1', 'done');

    expect(store.tasks()[0]?.status).toBe('done');
    expect(store.done()).toBe(2);
    expect(store.remaining()).toBe(1);
  });

  it('removes a task', () => {
    store.remove('seed-2');

    expect(store.total()).toBe(2);
    expect(store.tasks().some((task) => task.id === 'seed-2')).toBe(false);
  });

  it('restores the seed on reset', () => {
    store.add('Новая задача');
    store.reset();

    expect(store.total()).toBe(3);
    expect(store.tasks().map((task) => task.id)).toEqual(['seed-1', 'seed-2', 'seed-3']);
  });
});
