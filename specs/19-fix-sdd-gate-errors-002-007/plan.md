---
id: 19-fix-sdd-gate-errors-002-007
---

# План реализации 019

## Архитектурное решение

Исправление метаданных в спецификациях и тестовых файлах для соответствия правилам SDD. Изменения носят чисто описательный характер и не затрагивают бизнес-логику.

## Затрагиваемые файлы

- `specs/2-sdd-guardrails/tasks.md`
- `specs/2-sdd-guardrails/spec.md`
- `specs/3-single-source-regulation/tasks.md`
- `specs/3-single-source-regulation/spec.md`
- `specs/4-agent-model/tasks.md`
- `specs/4-agent-model/spec.md`
- `specs/5-sdlc-workflow/tasks.md`
- `specs/5-sdlc-workflow/spec.md`
- `specs/6-agent-handoff/tasks.md`
- `specs/6-agent-handoff/spec.md`
- `specs/7-test-quality-gates/tasks.md`
- `specs/7-test-quality-gates/spec.md`
- `src/tooling/002-test-toolchain.spec.ts`
- `src/tooling/docs.spec.ts`
- `src/tooling/4-agent-model.spec.ts`
- `src/tooling/codeowners.spec.ts`
- `src/tooling/5-sdlc-workflow.spec.ts`
- `src/tooling/6-agent-handoff.spec.ts`
- `src/tooling/7-test-quality-gates.spec.ts`
- `scripts/test-count-baseline.json`

## Данные и контракты

- Обновление статусов в `spec.md`.
- Обновление отметок выполнения в `tasks.md`.
- Исправление строк `// spec: NNN`.
- Обновление счетчиков тестов в JSON.

## Риски и откаты

- Риск: Ошибка в ручном подсчете тестов в `test-count-baseline.json`.
- Откат: Возврат к предыдущим значениям в JSON.

## План тестирования

1. Запуск `npm run sdd:gate` для проверки всех исправленных спецификаций.
2. Запуск `npm run verify` для проверки соответствия тестов и спецификаций.
