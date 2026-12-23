---
id: 2-sdd-guardrails
title: Guardrails для SDD-конвейера
status: implemented
owner: msantares
created: 2026-12-11
---

# 002 — Guardrails для SDD-конвейера

## Контекст

В репозитории три источника правды об одном процессе SDD: `AGENTS.md`, промпты `.opencode/agents/sdd-*.md` и тела `.opencode/commands/*.md`. Семь команд частично пересказывают алгоритм агентов, а все инварианты («сначала спека», «одна задача за раз», «[x] только после зелёного verify», `draft`/`review` — стоп) держатся только на послушании модели. При нарушении модель не получает автоматической обратной связи — спеку с нарушениями легко перепутать с утверждённой.

## Зачем

Перенести инварианты SDD из уговоров в текст промптов на детерминированные механизмы: статический гейт состояния спек, права на запись вместо просьб, сокращённые команды без дублей регламента и один источник регламента — skill. После этого порядок SDD проверяется кодом, а не памятью модели.

## Критерии приёмки

Формат Given / When / Then. Каждый критерий проверяется unit-тестом `src/tooling/sdd-gate.spec.ts` (vitest) или правилом программы `scripts/sdd-gate.mjs`.

### Блок 1 — Детерминированный гейт состояния спек

- **AC-1.** Дано `specs/NNN-имя/tasks.md` со списком задач, когда в нём после непомеченной задачи `[ ]` идёт помеченная `[x]` (задача закрыта с пропуском предыдущей), тогда `scripts/sdd-gate.mjs` завершается с ненулевым exit-кодом и называет файл и номер задачи (vitest, `src/tooling/sdd-gate.spec.ts`).
- **AC-2.** Дано спека со статусом `status: implemented`, когда в `tasks.md` есть хотя бы одна непомеченная задача `[ ]`, тогда гейт считает это ошибкой и завершается с ненулевым exit-кодом (vitest, `src/tooling/sdd-gate.spec.ts`).
- **AC-3.** Дано спека со статусом `status: draft` или `status: review`, когда в `tasks.md` есть хотя бы одна отмеченная задача `[x]`, тогда гейт считает это ошибкой и завершается с ненулевым exit-кодом (vitest, `src/tooling/sdd-gate.spec.ts`).
- **AC-4.** Дано `spec.md` с критериями приёмки `AC-1` … `AC-N`, когда в `tasks.md` нет задачи, упоминающей `AC-N` буквально или диапазоном вида `AC-2…AC-6` / `AC-2-AC-6`, покрывающим `AC-N`, тогда гейт считает это ошибкой и завершается с ненулевым exit-кодом. После нормализации `specs/1-task-board/tasks.md` (задача 5) `npm run sdd:gate` зелёный на текущем репозитории (vitest, `src/tooling/sdd-gate.spec.ts`).
- **AC-5.** Дано `package.json` в корне, когда в `scripts` нет `sdd:gate` или в `verify` шаг `sdd:gate` не идёт сразу после `spec:check`, тогда `scripts/sdd-gate.mjs` завершается с ненулевым exit-кодом и называет `package.json` и нарушенное правило; при корректной структуре ошибки нет. Если `package.json` отсутствует, проверка пропускается (vitest, `src/tooling/sdd-gate.spec.ts`).
- **AC-16.** Дано `package.json` и `tsconfig.spec.json`, когда запускается `npm run test:ci`, тогда `@types/node` есть в `devDependencies`, `node` указан в `compilerOptions.types` файла `tsconfig.spec.json`, и spec-тесты с импортами `node:*` компилируются и выполняются в общем прогоне.

### Блок 2 — Права вместо просьб (регрессионная защита)

- **AC-6.** Дано `.opencode/agents/sdd-impl.md`, когда читается его frontmatter, тогда гейт проверяет наличие правила `edit` `resource: '*'` `effect: deny` — регрессионная защита, чтобы будущая правка агента не сломала инвариант (проверка правилами `scripts/sdd-gate.mjs`).
- **AC-7.** Дано `.opencode/agents/sdd-test.md`, когда читается его frontmatter, тогда гейт проверяет то же правило `edit` `resource: '*'` `effect: deny` — регрессионная защита (проверка правилами `scripts/sdd-gate.mjs`).
- **AC-8.** Дано все файлы `.opencode/agents/*.md`, когда проверяются права `edit` во frontmatter, тогда гейт проверяет: `sdd-impl.md`, `sdd-test.md`, `sdd-orchestrator.md` имеют `resource: '*'` `effect: deny`; `sdd-spec.md` — единственный агент с `edit` allow на запись в `specs/**`; только `sdd-spec` ставит `[x]` в `tasks.md` и меняет статус спеки (проверка правилами `scripts/sdd-gate.mjs`).
- **AC-15.** Дано `.opencode/agents/sdd-impl.md`, когда читается frontmatter, тогда у него **нет** `edit` allow на пути, которые выносят вердикт его работе: `scripts/**` (включая `sdd-gate.mjs`), `package.json`, `.opencode/commands/**`, `.opencode/skills/**`, `AGENTS.md`; есть `edit` deny на `specs/**` и `.opencode/agents/**`; есть `dev_tools` allow на команды проверок (`npm run *`, `node scripts/cloudflare-error-parser.mjs *`) (проверка правилами `scripts/sdd-gate.mjs`).

  _Изменение по решению пользователя (P1-1, пакет исправления оркестрации): первоначальная формулировка требовала `edit` allow на `scripts/**`, `package.json`, `.opencode/commands/**`, `.opencode/skills/**`, `AGENTS.md` и `shell` allow на `node scripts/sdd-gate.mjs*`, `npm run sdd:gate`, `npm run spec:check`. Это создавало риск самозащиты — реализатор мог ослабить гейт и сделать `verify` зелёным; инцидент затирания `AGENTS.md` зафиксирован в `opencode.jsonc`. Требование `shell` allow также устарело: `sdd-impl` работает через action `dev_tools` (плагин `.opencode/plugins/dev-tools.ts`), а `shell` у него запрещён полностью (см. `docs/rules/dev_tools.md`)._

### Блок 3 — Слияние команд

- **AC-9.** Дано `.opencode/commands/`, когда считаются файлы `*.md`, тогда их не более 4: `sdd.md`, `verify.md`, `review.md`, `spec-check.md`; файлы `task-next.md`, `spec-new.md`, `spec-approve.md`, `spec-review.md` удалены (проверка правилами `scripts/sdd-gate.mjs`).
- **AC-10.** Дано тело каждой команды из `.opencode/commands/*.md`, когда оно читается, тогда тело содержит не более 10 строк (без frontmatter), не содержит нумерованного алгоритма из ≥ 3 шагов, и контекст передаётся через `$1` или `$ARGUMENTS` — если команде нужен аргумент; у `/verify` и `/spec-check` аргумент не требуется (проверка правилами `scripts/sdd-gate.mjs`).
- **AC-11.** Дано все `.opencode/commands/*.md`, когда в них искать строку длиной ≥ 40 символов (после `trim` и схлопывания пробелов), которая встречается и в `.opencode/skills/sdd/SKILL.md`, и в теле любой команды, тогда таких дублей нет — ссылки на `SKILL.md` и `AGENTS.md` под это правило не попадают; агенты не проверяются на дубли (проверка правилами `scripts/sdd-gate.mjs`).

### Блок 4 — Один skill с регламентом

- **AC-12.** Дано `.opencode/skills/sdd/SKILL.md`, когда читается его frontmatter, тогда есть поля `name` и `description` в формате OpenCode; тело содержит заголовки `## Инварианты`, `## Definition of Done`, `## Порядок конвейера`, `## Шаблон спеки`, `## Готовность задачи`, и под каждым заголовком непустое тело (проверка правилами `scripts/sdd-gate.mjs`).
- **AC-13.** Дано все `.opencode/commands/*.md`, когда в них искать нумерованный алгоритм конвейера из ≥ 3 шагов, тогда таких вложений не найдено; агенты `.opencode/agents/*.md` не проверяются на дубли регламента (проверка правилами `scripts/sdd-gate.mjs`).
- **AC-14.** Дано каждая команда из `.opencode/commands/*.md`, когда проверяется содержание, тогда в каждой есть хотя бы одна ссылка на `.opencode/skills/sdd/SKILL.md`; общие правила репозитория — на `AGENTS.md`; для агентов `.opencode/agents/*.md` ссылка на регламент не обязательна, но если она есть, она ведёт на `.opencode/skills/sdd/SKILL.md` или `AGENTS.md`; отсутствие ссылки у агента нарушением не считается; ссылка не считается копией регламента (проверка правилами `scripts/sdd-gate.mjs`).

## Вне области

- Изменения в CI-конфигурации и PR-шаблоне GitHub — отдельная спека (в этой итерации не выполняется).
- Уже выданные права `sdd-impl`/`sdd-test` (включая `README.md` у `impl` и `e2e/**` у `test`) в этой итерации не пересматриваются, кроме явного расширения прав `sdd-impl` по AC-15.
- Старые команды `.opencode/commands/task-next.md`, `spec-new.md`, `spec-approve.md`, `spec-review.md` удаляются сразу, deprecated-обёрток не делается.
- Гейт использует только статические правила, без артефакта-отчёта `specs/NNN/verify.log`.
- Плагины, custom tools OpenCode и новые MCP-серверы.
- Любые изменения кода приложения в `src/app/**`.
- Версии зависимостей и `package-lock.json` — кроме добавления `@types/node` по AC-16.
- Новые UI-библиотеки, state-менеджеры и CSS-фреймворки.

## Открытые вопросы

Нет — все вопросы решены: CI/PR-шаблон вне области; старые команды удаляются сразу; отчёт `verify.log` не нужен; `AGENTS.md` — общие правила репозитория, `SKILL.md` — SDD-процесс, взаимные ссылки без копирования текста.
