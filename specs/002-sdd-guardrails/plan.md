---
id: 002
status: approved
---

# План реализации 002

## Архитектурное решение

Инварианты SDD переносятся из уговоров в текст промптов на детерминированные механизмы:

1. `scripts/sdd-gate.mjs` — статический Node-скрипт (ESM, без git, без плагинов). Единая точка входа в `npm run verify` сразу после `spec:check`. Проверяет:
   - **состояние спек** (владение гейтом): `[x]` образуют непрерывный префикс; `[x]` после `[ ]` — нарушение; соответствие `status` и отметок выполнения, покрытие каждой `AC-N` задачей (включая диапазоны `AC-2…AC-6` / `AC-2-AC-6`);
   - **права агентов** (регрессионная защита): frontmatter `edit` allow/deny у `.opencode/agents/*.md`;
   - **структуру `.opencode/`**: число и имена файлов команд, длину тел команд, отсутствие нумерованного алгоритма конвейера в командах, наличие и frontmatter `SKILL.md` с обязательными заголовками, ссылки на регламент, отсутствие дублей регламента.
     Принимает необязательный аргумент `--root <dir>` (по умолчанию корень репозитория), чтобы тесты запускали его на фикстурах во временном каталоге; `npm run sdd:gate` запускается без аргументов.
     Формат вывода: `✓ sdd-gate: …` при успехе; `✖` и список нарушений с файлом и номером задачи/правила при ошибке.
     Выходит с кодом 0/1.
2. npm-скрипт `sdd:gate` в `package.json`, включённый в `npm run verify` сразу после `spec:check`.
3. Единый регламент в `.opencode/skills/sdd/SKILL.md` (frontmatter `name`/`description`, обязательные заголовки); команды и агенты ссылаются на него, дубли регламента удаляются.
4. Права агентов (`edit` allow/deny) уже выданы во frontmatter и в этой итерации не пересматриваются — гейт только защищает их от случайной поломки.

### Разделение ответственности

- `scripts/sdd-gate.mjs` владеет **состоянием**: `[x]` образуют непрерывный префикс; `[x]` после `[ ]` — нарушение; соответствие `status` и отметок, покрытие `AC` задачами, права агентов, структура команд и skill.
- `scripts/sdd-gate.mjs` также проверяет `package.json` (наличие скрипта `sdd:gate`, порядок шага `sdd:gate` в `verify` сразу после `spec:check`, пропуск при отсутствии файла) — правило AC-5, не дубль `spec-check`.
- `scripts/spec-check.mjs` владеет **структурой спеки**: обязательные файлы, разделы `spec.md`, допустимые статусы, ссылка на спеку в PR.
- Проверок одного и того же нарушения дважды не возникает.

## Затрагиваемые файлы

- `scripts/sdd-gate.mjs` — новый, статический гейт состояния спек и структуры `.opencode/`
- `src/tooling/sdd-gate.spec.ts` — новый, unit-тесты гейта (vitest, внутри `src/` чтобы подхватить текущий раннер и lint)
- `package.json` — скрипт `sdd:gate`, шаг в `npm run verify`; `@types/node` в `devDependencies` (только добавление, версии существующих пакетов не меняются)
- `package-lock.json` — обновляется при добавлении `@types/node`
- `.opencode/agents/sdd-impl.md` — bootstrap: `edit` allow на `scripts/**`, `package.json`, `.opencode/commands/**`, `.opencode/skills/**`, `AGENTS.md`; `shell` allow на `node scripts/sdd-gate.mjs*`, `npm run sdd:gate`, `npm run spec:check`; `.opencode/agents/**` и `specs/**` остаются запрещены (ручная правка пользователем, не задача конвейера)
- `.opencode/agents/sdd-test.md` — без изменений (права уже выданы, гейт защищает их регрессионно)
- `.opencode/agents/sdd-orchestrator.md` — без изменений (права уже выданы, гейт защищает их регрессионно)
- `.opencode/agents/sdd-spec.md` — без изменений (уже единственный с `edit` allow на `specs/**`, гейт защищает регрессионно)
- `.opencode/commands/sdd.md` — новый, конвейер по задаче
- `.opencode/commands/verify.md` — привести к ≤ 10 строк, аргумент не требуется
- `.opencode/commands/review.md` — привести к ≤ 10 строк, аргумент не требуется
- `.opencode/commands/spec-check.md` — привести к ≤ 10 строк, аргумент не требуется
- `.opencode/skills/sdd/SKILL.md` — новый, единый регламент SDD
- `AGENTS.md` — взаимная ссылка на skill как на источник регламента SDD (правила не меняются)
- Удалить: `.opencode/commands/task-next.md`, `spec-new.md`, `spec-approve.md`, `spec-review.md`
- `specs/001-task-board/tasks.md` — нормализовать упоминание AC (диапазон или явное перечисление), без изменения смысла задач

## Данные и контракты

- `scripts/sdd-gate.mjs` — exit-код 0 если всё ок, 1 при любом нарушении; ошибка сообщает файл и номер задачи/правило; вывод `✓ sdd-gate: …` / `✖` + список нарушений.
- `npm run sdd:gate` — вызывает скрипт без аргументов (корень репозитория по умолчанию).
- `npm run verify` — цепочка: `spec:check` → `sdd:gate` → `lint` → `test:ci` → `build`.

### Обоснование размещения тестов в `src/tooling/`

`tsconfig.app.json` содержит `files: ["src/main.ts"]` и `include: ["src/**/*.d.ts"]` — файл `src/tooling/sdd-gate.spec.ts` не попадает в сборку приложения. `tsconfig.spec.json` — `"node"` в `compilerOptions.types` (чтобы spec-тесты с импортами `node:*`, например `node:child_process` в `sdd-gate.spec.ts`, компилировались в `test:ci`); `include: ["src/**/*.spec.ts"]` — тест подхватит unit-test builder `@angular/build:unit-test`. `lintFilePatterns` в линтере — `["src/**/*.ts", "src/**/*.html"]` — файл попадёт в `npm run lint`. Конфиги не меняются.

## Риски и откаты

- Удаление команд ломает привычные `/spec-approve`, `/spec-new`, `/spec-review`, `/task-next` — откат: вернуть файлы из git (deprecated-обёрток не делается, см. «Вне области»).
- Добавление `sdd:gate` в `verify` может покраснеть в CI на старых specs с нарушениями порядка — откат: поправить спецификации перед слиянием или вынести шаг из `verify`.
- Порядок задач гарантирует, что каждая задача оставляет `npm run verify` зелёным: сначала состояние спек, затем приведение `.opencode/` в порядок, и только потом структурные правила гейта.
- Изменения затрагивают только `specs/`, `.opencode/`, `scripts/`, `package.json`, `src/tooling/`; `src/app/**` не трогается (вне области).
- `@types/node` тянет изменение `package-lock.json`; CI использует `npm ci`, поэтому lock обязан быть обновлён тем же коммитом; откат — убрать пакет, строку `node` и вернуть lock из git.
- Расширение прав `sdd-impl` до `.opencode/commands/**` и `.opencode/skills/**` не даёт эскалации, потому что `.opencode/agents/**` остаётся под deny; откат — вернуть прежний frontmatter из git.

## План тестирования

- Unit: `src/tooling/sdd-gate.spec.ts` (vitest) — тесты правил состояния спек (AC-1…AC-4) и тесты структурных правил на фикстурах во временном каталоге (AC-6…AC-14).
- `npm run spec:check` — зелёный (предупреждение про `draft` допустимо).
- `npm run verify` — зелёный итоговый прогон.
