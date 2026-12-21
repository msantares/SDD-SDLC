---
id: 001-task-board
status: approved
---

# План реализации 001

## Архитектурное решение

- Состояние — единственный источник истины в `TaskStore` (singleton через `providedIn: 'root'`), внутри `signal<readonly Task[]>`.
- Производные значения (`total`, `done`, `remaining`) — `computed()`, не пересчитываются вручную.
- UI — standalone-компонент `TaskBoard`, загружаемый лениво через `loadComponent` в `app.routes.ts`.
- Статусы — закрытое множество строк `TaskStatus = 'todo' | 'doing' | 'done'`, колонки описаны константой `COLUMNS`.
- Zoneless (по умолчанию в Angular 21+) и `OnPush` (по умолчанию в Angular 22+) — обновлений через сигналы достаточно, `ChangeDetectorRef` не нужен.

## Затрагиваемые файлы

- `src/app/core/task.model.ts` — типы `Task`, `TaskStatus`.
- `src/app/core/task-store.ts` — состояние и мутации (`add`, `setStatus`, `remove`, `reset`).
- `src/app/features/task-board/task-board.{ts,html,css}` — представление и пользовательские события.
- `src/app/app.routes.ts` — ленивая загрузка фичи.
- `src/app/core/task-store.spec.ts`, `e2e/task-board.spec.ts` — тесты под AC.

## Данные и контракты

```ts
type TaskStatus = 'todo' | 'doing' | 'done';

interface Task {
  readonly id: string;
  readonly title: string;
  readonly status: TaskStatus;
}
```

Backend нет: стартовые задачи задаются константой `SEED`.

## Риски и откаты

- Риск: вызов `tasksOf(column)` в шаблоне фильтрует массив на каждом изменении. Для полигона это приемлемо; при росте — заменить на `computed`-словарь по статусам.
- Откат: изменение изолировано в новой фиче, откат — revert коммита.

## План тестирования

- Unit (`task-store.spec.ts`): AC-2, AC-3, AC-4, AC-5, AC-6 — на уровне стора, без DOM.
- E2E (`e2e/task-board.spec.ts`): AC-1, AC-2, AC-4, AC-5, AC-6, AC-7 — на собранном приложении в Chromium.
