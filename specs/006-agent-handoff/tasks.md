---
id: 006
status: implemented
---

# Задачи 006

Задачи мелкие (≤ 1 файла или ≤ 1 логической смены). Агент берёт ровно одну задачу за раз.

- [x] 1. Добавить в `.opencode/agents/sdd-review.md` машинный вердикт `APPROVED` / `CHANGES_REQUESTED` первой строкой → AC-1
- [x] 2. Описать в `.opencode/agents/sdd-orchestrator.md` передачу задачи по путям без вставки содержимого файлов и разбор вердикта по токену → AC-2
- [x] 3. Добавить в `.opencode/agents/sdd-orchestrator.md` напоминание про `/compact` или новую сессию → AC-3
- [x] 4. Добавить в `.opencode/agents/sdd-impl.md` и `.opencode/agents/sdd-test.md` правило перечитывать запись и нарезать её по логическим блокам → AC-4
- [x] 5. Добавить в `.opencode/agents/sdd-spec.md` запрет копировать TypeScript-типы в спеку → AC-5
- [x] 6. Написать тесты `src/tooling/006-agent-handoff.spec.ts` под AC-1…AC-5 → AC-1…AC-5
- [x] 7. Прогнать `npm run verify` и `npm run format:check`: новые тесты и гейты зелёные, остаточные падения — уже существовавшие до задачи (`004-agent-model.spec.ts`, `codeowners.spec.ts`) → AC-1…AC-5
