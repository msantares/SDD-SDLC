---
id: 28-angular-mcp
---

# План реализации 28

## Архитектурное решение

Один и тот же сервер `npx @angular/cli mcp --read-only` (stdio, `type: local`) подключается
в OpenCode:

- **OpenCode** — `opencode.jsonc`: блок `mcp.servers.angular`. `--read-only` не регистрирует
  `run_target`, `devserver_start`, `devserver_stop` на уровне CLI. Дополнительно в массиве
  `permissions` — глобальный `angular_* → deny`, затем allow только на три инструмента
  чтения. Глобальные правила наследуются всеми агентами; frontmatter агентов не меняется.
  Это вторая линия защиты: отсекает read-only `ai_tutor` (prompt injection),
  `onpush_zoneless_migration`, `devserver_wait_for_build` и сработает, если сервер запустят
  без `--read-only`.

## Затрагиваемые файлы

- `opencode.jsonc` — `mcp.servers.angular` и правила `angular_*` в `permissions`
- `docs/rules/permissions.md` — раздел о глобальных правилах `angular_*` (подразделы
  агентов не меняются — инвариант спеки 25, AC-4 сохраняется)
- `docs/rules/mcp.md` — новый модуль: подключение, перечень инструментов, guard
- `packages/sdd-kit/tests/25-agent-prompt-single-source/prompt-budget.spec.ts` — порог и
  число файлов инструкций (17 → 18)
- `packages/sdd-kit/tests/28-angular-mcp/*.spec.ts` — мета-тесты AC-1…AC-4

## Данные и контракты

Сервер:

```jsonc
command: ["npx", "-y", "@angular/cli", "mcp", "--read-only"]
```

Инструменты Angular CLI 22.3.1 (https://angular.dev/ai/mcp; `isReadOnly` проверен в
`node_modules/@angular/cli/lib/cli-L7D4YYW3.js`):

| Инструмент                           | `isReadOnly` | Регистрируется с `--read-only` | Разрешён в OpenCode |
| ------------------------------------ | ------------ | ------------------------------ | ------------------- |
| `search_documentation`               | `true`       | да                             | да                  |
| `get_best_practices`                 | `true`       | да                             | да                  |
| `list_projects`                      | `true`       | да                             | да                  |
| `onpush_zoneless_migration`          | `true`       | да                             | нет (deny)          |
| `devserver_wait_for_build`           | `true`       | да                             | нет (deny)          |
| `ai_tutor`                           | `true`       | да                             | нет (deny)          |
| `run_target`                         | `false`      | нет                            | нет (deny)          |
| `devserver_start` / `devserver_stop` | `false`      | нет                            | нет (deny)          |

Имена action в OpenCode — `<server>_<tool>`, то есть `angular_search_documentation` и т. д.

## Риски и откаты

- **Обход guard** → `--read-only` убирает пишущие инструменты; глобальный `angular_* → deny`
  и allow только на чтение отсекают `ai_tutor` и служат второй линией, если сервер запустят
  без флага; мета-тест проверяет отсутствие allow `angular_*` во frontmatter агентов.
- **Бюджет инструкций** (свободно 40 символов) → порог `INSTRUCTION_BUDGET` и число файлов
  поднимаются в той же задаче, что и `docs/rules/mcp.md`.
- **npx тянет сеть** → локальный `@angular/cli` 22.3.1 уже в `node_modules`, `npx`
  разрешает его без скачивания (проверено `npx @angular/cli mcp --help`).
- **`--local-only` не используется** → `search_documentation` имеет `isLocalOnly: false`
  (`cli-L7D4YYW3.js:1368`); с `--local-only` документация пропала бы.
- Откат: удалить блок `mcp` и правила `angular_*` из `opencode.jsonc`, удалить
  `docs/rules/mcp.md` и тесты 28.

## План тестирования

- Мета-тесты `packages/sdd-kit/tests/28-angular-mcp/`:
  - `opencode.jsonc` содержит `mcp.servers.angular` с командой и `--read-only` (AC-1);
  - `permissions` содержит deny `angular_*` и allow только на чтение; во frontmatter
    агентов нет allow `angular_*` (AC-2);
  - глобальные правила `angular_*` описаны в `docs/rules/permissions.md` отдельным
    разделом, подразделы агентов не содержат `angular_*` (AC-3);
  - `docs/rules/mcp.md` существует, порог бюджета обновлён (AC-4).
- E2E не нужны: поведение приложения не меняется.
