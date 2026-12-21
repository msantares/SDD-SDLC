---
id: 019
title: Fix sdd:gate errors for 002-007
status: approved
owner: msantares
created: 2026-12-20
---

# 019 — Fix sdd:gate errors for 002-007

## Контекст

Команда `sdd:gate` выдает ошибки для спецификаций 002-007. Основные проблемы:

1. В `tasks.md` для этих спецификаций не упомянуты AC-1 (или другие AC).
2. В `spec.md` статус "implemented", но задачи не отмечены как выполненные.
3. В файлах `src/tooling/...` и других местах указаны неверные или несуществующие объявления `// spec: NNN`.
4. В `scripts/test-count-baseline.json` количество тестов не соответствует реальности для файлов `src/tooling/004-agent-model.spec.ts`, `src/tooling/005-sdlc-workflow.spec.ts`, `src/tooling/006-agent-handoff.spec.ts`, `src/tooling/007-test-quality-gates.spec.ts`.

## Зачем

Чтобы успешно пройти проверку `sdd:gate` и обеспечить корректную связь между тестами и критериями приёмки спецификаций 002-007.

## Критерии приёмки

- **AC-1.** Файлы `tasks.md` для спецификаций 002-007 корректны:
  - Для 002: задачи отмечены как выполненные, есть ссылки на AC-1...AC-8, AC-15, AC-16.
  - Для 003: задачи отмечены как выполненные, есть ссылки на AC-1...AC-6.
  - Для 004: задачи отмечены как выполненные, есть ссылки на AC-1...AC-11.
  - Для 005: задачи отмечены как выполненные, есть ссылки на AC-1...AC-8.
  - Для 006: задачи отмечены как выполненные, есть ссылки на AC-1...AC-5.
  - Для 007: задачи отмечены как выполненные, есть ссылки на AC-1...AC-10.
- **AC-2.** Файлы `spec.md` для спецификаций 002-007 корректны (статус синхронизирован с выполненными задачами).
- **AC-3.** Все объявления `// spec: NNN` в указанных файлах исправлены:
  - `src/tooling/002-test-toolchain.spec.ts` -> `// spec: 002-sdd-guardrails`
  - `src/tooling/docs.spec.ts` -> `// spec: 003-single-source-regulation`
  - `src/tooling/004-agent-model.spec.ts` -> `// spec: 004-agent-model`
  - `src/tooling/codeowners.spec.ts` -> `// spec: 004-agent-model`
  - `src/tooling/005-sdlc-workflow.spec.ts` -> `// spec: 005-sdlc-workflow`
  - `src/tooling/006-agent-handoff.spec.ts` -> `// spec: 006-agent-handoff`
  - `src/tooling/007-test-quality-gates.spec.ts` -> `// spec: 007-test-quality-gates`
- **AC-4.** Файл `scripts/test-count-baseline.json` обновлен с актуальными данными:
  - `src/tooling/004-agent-model.spec.ts`: 1
  - `src/tooling/005-sdlc-workflow.spec.ts`: 6
  - `src/tooling/006-agent-handoff.spec.ts`: 5
  - `src/tooling/007-test-quality-gates.spec.ts`: 0
- **AC-5.** Дано выполнение команды `npm run sdd:gate`, когда она завершается, тогда она не должна содержать ошибок для спецификаций 002-007.
- **AC-6.** Критерии приёмки (AC) для спецификаций 002-007 упомянуты в соответствующих тестовых файлах.

## Вне области

- Изменение логики тестов.
- Изменение функционала модулей.
- Изменение дизайна.

## Открытые вопросы

- [ ] Нет.
