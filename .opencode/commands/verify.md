---
description: Полный прогон проверок через sdd-verify
agent: sdd-verify
subagent: true
---

Следуй регламенту `.opencode/skills/sdd/SKILL.md` и правилам `AGENTS.md`.

Прогони полный набор: `npm run verify`, `npm run format:check`, при изменении пользовательского поведения — `npm run e2e`.

Ничего не правь. Отчёт: результат каждой команды, покрытие, бюджеты сборки, точные причины падений.
