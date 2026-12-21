import { Component, inject, signal } from '@angular/core';

import { TaskStore } from '../../../entities/task/state/task-store';
import { type Task, type TaskStatus } from '../../../entities/task/model/task.model';

interface Column {
  readonly id: TaskStatus;
  readonly label: string;
}

const COLUMNS: readonly Column[] = [
  { id: 'todo', label: 'К выполнению' },
  { id: 'doing', label: 'В работе' },
  { id: 'done', label: 'Готово' },
];

@Component({
  selector: 'app-task-board',
  templateUrl: './task-board.html',
  styleUrl: './task-board.css',
})
export class TaskBoard {
  private readonly store = inject(TaskStore);

  protected readonly columns = COLUMNS;
  protected readonly tasks = this.store.tasks;
  protected readonly total = this.store.total;
  protected readonly remaining = this.store.remaining;
  protected readonly draft = signal('');

  protected tasksOf(column: Column): readonly Task[] {
    return this.tasks().filter((task) => task.status === column.id);
  }

  protected onDraftInput(value: string): void {
    this.draft.set(value);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.store.add(this.draft());
    this.draft.set('');
  }

  protected advance(task: Task): void {
    const next: TaskStatus = task.status === 'todo' ? 'doing' : 'done';
    this.store.setStatus(task.id, next);
  }

  protected remove(id: string): void {
    this.store.remove(id);
  }

  protected reset(): void {
    this.store.reset();
    this.draft.set('');
  }
}
