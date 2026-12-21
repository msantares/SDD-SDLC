import { Injectable, computed, signal } from '@angular/core';

import { type Task, type TaskStatus } from '../model/task.model';

const SEED: readonly Task[] = [
  { id: 'seed-1', title: 'Описать спеку задачи', status: 'todo' },
  { id: 'seed-2', title: 'Согласовать спеку с командой', status: 'doing' },
  { id: 'seed-3', title: 'Настроить CI', status: 'done' },
];

/** Single source of truth for the task board state. */
@Injectable({ providedIn: 'root' })
export class TaskStore {
  private readonly state = signal<readonly Task[]>(SEED);
  private sequence = 0;

  readonly tasks = this.state.asReadonly();
  readonly total = computed(() => this.state().length);
  readonly done = computed(() => this.state().filter((task) => task.status === 'done').length);
  readonly remaining = computed(() => this.total() - this.done());

  add(title: string): void {
    const trimmed = title.trim();
    if (trimmed.length === 0) {
      return;
    }

    this.sequence += 1;
    const task: Task = {
      id: `task-${this.sequence}`,
      title: trimmed,
      status: 'todo',
    };

    this.state.update((tasks) => [...tasks, task]);
  }

  setStatus(id: string, status: TaskStatus): void {
    const update = (tasks: readonly Task[]): readonly Task[] =>
      tasks.map((task) => (task.id === id ? { ...task, status } : task));

    this.state.update(update);
  }

  remove(id: string): void {
    this.state.update((tasks) => tasks.filter((task) => task.id !== id));
  }

  reset(): void {
    this.sequence = 0;
    this.state.set(SEED);
  }
}
