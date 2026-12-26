# MCP: Angular CLI

Официальный MCP-сервер Angular CLI (`@angular/cli` 22.3.1) подключён в OpenCode.
Сервер запускается с флагом `--read-only`.

## Подключение

- **OpenCode** — блок `mcp.servers.angular` в `opencode.jsonc`:
  `["npx", "-y", "@angular/cli", "mcp", "--read-only"]`, `type: "local"`.

## Инструменты

С `--read-only` CLI регистрирует только инструменты с `isReadOnly: true`; `run_target`,
`devserver_start` и `devserver_stop` не регистрируются вовсе.

| Инструмент                          | Разрешён агентам OpenCode |
| ----------------------------------- | ------------------------- |
| `angular_search_documentation`      | да                        |
| `angular_get_best_practices`        | да                        |
| `angular_list_projects`             | да                        |
| `angular_onpush_zoneless_migration` | нет (deny)                |
| `angular_devserver_wait_for_build`  | нет (deny)                |
| `angular_ai_tutor`                  | нет (deny)                |

## Правило доступа

`--read-only` — первая линия защиты. Вторая — глобальные правила `angular_*` в
`opencode.jsonc`: `deny` по умолчанию и `allow` только на три инструмента чтения.
Пишущие инструменты MCP агентам запрещены; при необходимости запуск выполняется вручную.
Подробности — в `docs/rules/permissions.md`.
