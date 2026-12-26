---
id: 28-angular-mcp
title: Angular MCP-сервер в OpenCode
status: implemented
owner: msantares
created: 2026-12-26
---

# 28 — Angular MCP-сервер в OpenCode

## Контекст

Angular CLI 22.3.1 (`apps/web/package.json:18`) содержит команду `mcp` — официальный
MCP-сервер Angular. Проверено: `npx @angular/cli mcp --help` печатает опции `--root`,
`--read-only`, `--local-only`; сервер регистрирует инструменты `search_documentation`,
`get_best_practices`, `list_projects`, `run_target`, `devserver_start`, `devserver_stop`,
`devserver_wait_for_build`, `ai_tutor`, `onpush_zoneless_migration`
(https://angular.dev/ai/mcp).

Флаг `--read-only` в коде CLI фильтрует объявления по `isReadOnly`:
`if (options.readOnly) { toolDeclarations = toolDeclarations.filter((tool) => tool.isReadOnly); }`
(`node_modules/@angular/cli/lib/cli-L7D4YYW3.js:2864-2865`). Проверено по объявлениям:
`isReadOnly: false` у `run_target` (`:2756`), `devserver_start` (`:1163`), `devserver_stop`
(`:1217`); `isReadOnly: true` у `search_documentation` (`:1367`), `get_best_practices`
(`:886`), `list_projects` (`:2192`), `onpush_zoneless_migration` (`:1970`),
`devserver_wait_for_build` (`:1293`), `ai_tutor` (`:727`). `search_documentation` имеет
`isLocalOnly: false` (`:1368`), поэтому `--local-only` не используется — иначе документация
пропадёт.

Сейчас сервер не подключён ни в одном клиенте репозитория: в `opencode.jsonc` нет ключа
`mcp` — ни агенты, ни ручные сессии OpenCode инструментов Angular не видят.

Спека 2 выносит MCP за скобки: `specs/2-sdd-guardrails/spec.md:59` — «Плагины, custom tools
OpenCode и новые MCP-серверы» в разделе «Вне области». Значит, подключение — отдельная спека.

Два ограничения, которые определяют решение:

- **`--read-only` закрывает пишущие инструменты, но не все риски.** У SDD-агентов
  `shell: '*' → deny`, а команды доступны только через allow-list `dev_tools`
  (`docs/rules/dev_tools.md:19-21`). Базовая политика OpenCode для любого агента —
  `{ action: '*', resource: '*', effect: 'allow' }` (https://opencode.ai/docs/permissions/).
  Сервер с `--read-only` не регистрирует `run_target`, `devserver_start`, `devserver_stop`,
  но оставляет read-only `ai_tutor` (инструмент переписывает инструкции ассистента под
  тьютора — prompt injection), `onpush_zoneless_migration` и `devserver_wait_for_build`.
  Поэтому в `opencode.jsonc` всё равно нужны явные правила `angular_*`: deny по умолчанию и
  allow только на три инструмента чтения — вторая линия защиты, если сервер запустят без
  `--read-only`.
- **Бюджет инструкций исчерпан.** Замер: 56679 из 56719 символов
  (`packages/sdd-kit/tests/25-agent-prompt-single-source/prompt-budget.spec.ts:20`),
  свободно 40 символов; тест фиксирует ровно 17 файлов инструкций (`:150`). Любая правка
  `docs/rules/*.md` или промптов агентов требует синхронного обновления этого теста.

## Зачем

Дать пользователю и агентам доступ к официальным инструментам Angular CLI и документации
angular.dev, не ослабляя существующий guard: пишущие инструменты MCP остаются за пределами
прав SDD-агентов.

## Критерии приёмки

- **AC-1.** Дано `opencode.jsonc`, когда читается блок `mcp.servers`, тогда там есть сервер
  `angular` с `type: "local"` и `command`, начинающимся с `npx` и содержащим `@angular/cli`,
  `mcp` и `--read-only`; поле `disabled` отсутствует или равно `false`; существующие ключи
  `model`, `default_agent`, `permissions`, `providers`, `instructions` сохранены.
- **AC-2.** Дано `opencode.jsonc`, когда читается массив `permissions`, тогда в нём есть
  правило `action: "angular_*"`, `resource: "*"`, `effect: "deny"`, а после него — allow
  только на три инструмента чтения: `angular_search_documentation`,
  `angular_get_best_practices`, `angular_list_projects`. Ни один агент
  `.opencode/agents/*.md` не имеет allow на `angular_*` (включая `angular_run_target`,
  `angular_devserver_start`, `angular_devserver_stop`,
  `angular_devserver_wait_for_build`, `angular_onpush_zoneless_migration`, `angular_ai_tutor`).
- **AC-3.** Дано `opencode.jsonc` и `docs/rules/permissions.md`, когда сравниваются правила
  action `angular_*`, тогда глобальные правила `angular_*` описаны в
  `docs/rules/permissions.md` в отдельном разделе (не в подразделах агентов), а frontmatter
  `.opencode/agents/*.md` не меняется и не содержит allow на `angular_*`; инвариант
  спецификации 25, AC-4 (синхронность подразделов агентов с frontmatter) сохраняется.
- **AC-4.** Дано `docs/rules/`, когда считается бюджет инструкций, тогда существует модуль
  `docs/rules/mcp.md` с подключением OpenCode, перечнем инструментов и правилом
  «`--read-only` + allow только на чтение»; в
  `packages/sdd-kit/tests/25-agent-prompt-single-source/prompt-budget.spec.ts` в той же
  задаче обновлены порог `INSTRUCTION_BUDGET` и число файлов инструкций (17 → 18), и
  суммарный объём не превышает новый порог.
- **AC-5.** Дано `packages/sdd-kit/tests/28-angular-mcp/`, когда выполняются мета-тесты,
  тогда они покрывают AC-1…AC-4: наличие сервера и `--read-only` в `opencode.jsonc`, состав
  правил `angular_*` в `opencode.jsonc`, отсутствие allow `angular_*` в frontmatter
  агентов, синхронность с `docs/rules/permissions.md`, актуальность порога бюджета.

## Вне области

- Новые зависимости и изменение версий: `@angular/cli` 22.3.1 уже установлен
  (`apps/web/package.json:18`), `package-lock.json` не меняется.
- Подключение других MCP-серверов (context7, filesystem, git и т. п.).
- Изменение состава SDD-агентов, их моделей и существующих правил `edit` / `shell` /
  `dev_tools`.
- Изменение frontmatter `.opencode/agents/*.md`: правила `angular_*` задаются глобально в
  `opencode.jsonc` и наследуются агентами; агентские allow на `angular_*` не добавляются.
- Правка `.opencode/skills/sdd/SKILL.md` и регламента конвейера.
- Правка кода приложения в `apps/web/src/**`.
- E2E-тесты: поведение приложения не меняется, все артефакты — конфиги, документация и
  мета-тесты.

## Открытые вопросы

- [x] Состав инструментов для SDD-агентов: только чтение (`search_documentation`,
      `get_best_practices`, `list_projects`). Решение пользователя: `run_target` и полный
      набор не нужен; при необходимости запускается вручную.
