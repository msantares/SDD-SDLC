---
id: 25-agent-prompt-single-source
status: draft
---

# Задачи 25

Порядок существенен: задачи 1–2 (red-фаза) до правок, задача 3 (зачистка дублей) до задачи 4
(расширение гейта), задача 6 (цепочка verify) до задачи 7 (обновление мета-теста 004).

- [ ] 1. Написать мета-тесты `packages/sdd-kit/tests/25-agent-prompt-single-source/prompt-budget.spec.ts` с объявлением `// spec: 25-agent-prompt-single-source`: отсутствие раздела «Протокол делегирования задач» в `sdd-impl.md` и его наличие в `sdd-orchestrator.md` (AC-1); суммарный объём 14 файлов инструкций не превышает порог (AC-3). Красная фаза.
- [ ] 2. Написать мета-тесты: совпадение allow-правил `edit`/`dev_tools` из frontmatter шести агентов с `docs/rules/permissions.md` (AC-4); совпадение `model` во frontmatter агентов с `opencode.jsonc` (AC-5); наличие `format:check` в `scripts.verify` и описание одной и той же цепочки в `workflow.md`, `SKILL.md`, `sdd-verify.md` (AC-6). Красная фаза.
- [ ] 3. Удалить из `.opencode/agents/sdd-impl.md:100-121` раздел «Протокол делегирования задач» и перенести его в `.opencode/agents/sdd-orchestrator.md` без изменения смысла (AC-1).
- [ ] 4. Удалить из `.opencode/agents/sdd-orchestrator.md:109-121` дубли инвариантов `.opencode/skills/sdd/SKILL.md:10-19`, оставив ссылку на раздел и правило остановки при нарушении; расширить `checkLiteralDuplicates` в `packages/sdd-kit/src/sdd-gate.mjs:177-214` парой «`SKILL.md`↔`.opencode/agents/*.md`» (AC-2).
- [ ] 5. Синхронизировать `docs/rules/permissions.md` с frontmatter шести агентов: добавить `git add`/`git rm` у `sdd-impl`, право `sdd-test` на `packages/sdd-kit/tests/**/*.spec.ts`, права `sdd-impl` на `docs/**` и `README.md`; убрать обещания прав, которых нет в конфигурации. Разделы «General Restrictions» и «Tool Restrictions» сохранить (AC-4).
- [ ] 6. Добавить `format:check` в конец цепочки `scripts.verify` в `package.json:33`; обновить `docs/rules/workflow.md:23-31`, Definition of Done в `SKILL.md:38-44` и базовый набор команд в `.opencode/agents/sdd-verify.md` (AC-6).
- [ ] 7. Обновить ожидаемую цепочку в `packages/sdd-kit/tests/4-agent-model/agent-model.spec.ts:58-66`; число утверждений теста не уменьшать (AC-6).
- [ ] 8. Прогнать `npm run format`, затем `npm run verify`, `npm run test:sdd`, `npm run format:check`; убедиться, что мета-тесты 002, 003, 007, 012, 013, 016, 019, 020, 021 зелёные и число их тестов не уменьшилось (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6).
- [ ] 9. Пересобрать `packages/sdd-kit/test-count-baseline.json` командой `npm run test:count` и зафиксировать фактический объём инструкций в пороге мета-теста бюджета (AC-3).
