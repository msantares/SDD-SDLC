import { type Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Angular 22 · SDD Lab',
    loadComponent: () => import('./features/task-board/task-board').then((m) => m.TaskBoard),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
