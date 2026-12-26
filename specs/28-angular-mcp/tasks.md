---
id: 28-angular-mcp
---

# Задачи 28

Порядок существенен: задачи 1, 3 и 6 — red-фаза мета-тестов до правок конфигов и
документации; задача 4 до задачи 5 (правила в `opencode.jsonc` до синхронизации
`docs/rules/permissions.md`); задача 7 до задачи 8 (создание `docs/rules/mcp.md` до
обновления порога бюджета); задача 9 — прогон проверок.

- [x] 1. Написать мета-тесты `packages/sdd-kit/tests/28-angular-mcp/mcp-config.spec.ts` с объявлением `// spec: 28-angular-mcp`: `opencode.jsonc` содержит `mcp.servers.angular` с `type: "local"` и командой `npx … @angular/cli … mcp … --read-only`. Красная фаза. (AC-1)
- [x] 2. Добавить в `opencode.jsonc` блок `mcp.servers.angular` с командой `["npx", "-y", "@angular/cli", "mcp", "--read-only"]`; существующие ключи `model`, `default_agent`, `permissions`, `providers`, `instructions` не трогать. (AC-1)
- [x] 3. Написать мета-тесты `packages/sdd-kit/tests/28-angular-mcp/mcp-permissions.spec.ts`: в `permissions` есть `angular_* → deny` и allow только на `angular_search_documentation`, `angular_get_best_practices`, `angular_list_projects`; во frontmatter всех шести агентов нет allow на `angular_*` (включая `angular_run_target`, `angular_devserver_start`, `angular_devserver_stop`, `angular_devserver_wait_for_build`, `angular_onpush_zoneless_migration`, `angular_ai_tutor`). Красная фаза. (AC-2)
- [x] 4. Добавить в `opencode.jsonc` правила `angular_*`: общий deny и allow на три инструмента чтения после него. (AC-2)
- [x] 5. Синхронизировать `docs/rules/permissions.md`: добавить отдельный раздел о глобальных правилах `angular_*` из `opencode.jsonc` и перечень разрешённых инструментов; подразделы агентов не менять. (AC-3)
- [x] 6. Написать мета-тест `packages/sdd-kit/tests/28-angular-mcp/mcp-docs.spec.ts`: `docs/rules/mcp.md` существует и содержит подключение OpenCode, перечень инструментов и правило «`--read-only` + allow только на чтение»; `docs/rules/permissions.md` содержит раздел `angular_*`; порог бюджета покрывает 18 файлов. Красная фаза. (AC-3, AC-4)
- [x] 7. Создать `docs/rules/mcp.md`: подключение в OpenCode, перечень инструментов Angular MCP, правило «пишущие инструменты SDD-агентам запрещены, `--read-only` + allow только на чтение». (AC-4)
- [x] 8. Обновить `packages/sdd-kit/tests/25-agent-prompt-single-source/prompt-budget.spec.ts`: порог `INSTRUCTION_BUDGET` поднять до нового значения и число файлов инструкций 17 → 18; утверждения теста не уменьшать. (AC-4)
- [x] 9. Прогнать `npm run format`, затем `npm run verify`, `npm run test:sdd`, `npm run format:check`; убедиться, что мета-тесты 28 зелёные и мета-тесты 002, 003, 007, 012, 013, 016, 019, 020, 021, 025, 027 не упали. (AC-1, AC-2, AC-3, AC-4, AC-5)
