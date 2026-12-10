export type TaskStatus = 'todo' | 'doing' | 'done';

export interface Task {
  readonly id: string;
  readonly title: string;
  readonly status: TaskStatus;
}
