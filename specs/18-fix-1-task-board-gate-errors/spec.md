---
id: 18-fix-1-task-board-gate-errors
title: Fix sdd:gate errors for 1-task-board
status: implemented
owner: msantares
created: 2026-12-20
---

# 018 — Fix sdd:gate errors for 1-task-board

## Контекст

Команда `sdd:gate` выдает ошибки для спецификации `1-task-board`. Причины:

1. В тестовых файлах (`src/app/core/task-store.spec.ts`, `src/app/features/task-board/task-board.spec.ts`, `e2e/task-board.spec.ts`) названия тестов не содержат обязательных меток AC-1...AC-7.
2. В файле `e2e/task-board.spec.ts` указан неверный путь к спецификации.
3. В `scripts/test-count-baseline.json` неверно указано количество тестов для некоторых файлов.

## Зачем

Чтобы успешно пройти проверку `sdd:gate` и обеспечить корректную связь между тестами и критериями приёмки спецификации 001.

## Критерии приёмки

- **AC-1.** В файле `src/app/core/task-store.spec.ts` названия тестов содержат метки AC-1...AC-6 — те критерии, которые относятся к логике стора (AC-7 — доступность, проверяется в UI-тестах `task-board.spec.ts` и `e2e/task-board.spec.ts`).
- **AC-2.** В файле `src/app/features/task-board/task-board.spec.ts` названия тестов, относящихся к функционалу спецификации 1-task-board, содержат соответствующие метки AC-1...AC-7.
- **AC-3.** Дано файл `e2e/task-board.spec.ts`, когда выполняется `npm run verify`, тогда названия тестов, относящихся к функционалу спецификации 1-task-board, должны содержать соответствующие метки AC-1...AC-7.
- **AC-4.** Дано файл `e2e/task-board.spec.ts`, когда выполняется `npm run verify`, тогда ссылка на спецификацию должна быть корректной (`specs/1-task-board/spec.md`).
- **AC-5.** Дано файл `scripts/test-count-baseline.json`, когда выполняется `npm run verify`, тогда количество тестов должно соответствовать реальности для файлов `src/app/core/task-store.spec.ts` и `src/app/features/task-board/task-board.spec.ts`.
- **AC-6.** Дано выполнение команды `npm run verify`, когда она завершается, тогда она не должна содержать ошибок `sdd:gate` для файлов, указанных в AC-1...AC-7 спецификации 001.
- **AC-7.** В тестовых файлах названия тестов содержат соответствующие метки AC-1...AC-7.

## Вне области

- Изменение логики работы TaskBoard.
- Изменение функционала TaskStore.
- Изменение дизайна интерфейса.

## Открытые вопросы

- [ ] Нет.
