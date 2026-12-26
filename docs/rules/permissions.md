# Permissions and Restrictions

Frontmatter `.opencode/agents/*.md` — исполняемая конфигурация, этот документ — её
человекочитаемое описание. Изменяются только вместе: правило без упоминания в документе
и наоборот — ошибка (спека 25, AC-4).

## Agent Permissions

По умолчанию всё запрещено (`effect: deny` на `*`). Ниже перечислены только правила
`effect: allow` соответствующего агента.

### sdd-impl

- `apps/web/**`
- `docs/**`
- `README.md`
- `.github/**`
- `npm run *`
- `ng test --no-watch --include=*`
- `npx prettier --write *`
- `npx prettier --check *`
- `node --check *`
- `node packages/sdd-kit/src/cloudflare-error-parser.mjs *`
- `git add *`
- `git rm *`
- `git status *`
- `git diff *`
- `git log *`
- `git show *`
- `git ls-files *`
- `git rev-parse *`
- `git grep *`
- `git blame *`

Правки тестовых файлов и `e2e/**` ему запрещены — это работа sdd-test.

### sdd-orchestrator

- `reports/pipeline/**` — состояние конвейера (шаг и число кругов)
- `node packages/sdd-kit/src/task-brief.mjs *` — сборка брифа задачи

Разрешён только вызов субагентов `sdd-*` (сам себя не вызывает).

### sdd-review

- `git diff *`
- `git status *`
- `git log *`
- `git show *`
- `git ls-files *`
- `git rev-parse *`
- `git grep *`
- `git blame *`
- `node packages/sdd-kit/src/cloudflare-error-parser.mjs *`

### sdd-spec

- `specs/**`
- `npm run spec:check`

### sdd-test

- `apps/web/src/**/*.spec.ts`
- `apps/web/src/**/*.test.ts`
- `packages/sdd-kit/tests/**/*.spec.ts`
- `e2e/**`
- `npm run *`
- `ng test --no-watch --include=*`
- `npx prettier --write *`
- `npx prettier --check *`
- `node --check *`
- `node packages/sdd-kit/src/cloudflare-error-parser.mjs *`
- `git status *`
- `git diff *`
- `git log *`
- `git show *`
- `git ls-files *`
- `git rev-parse *`
- `git grep *`
- `git blame *`

### sdd-verify

- `npm run *`
- `git diff *`
- `git status *`
- `git log *`
- `git show *`
- `git ls-files *`
- `git rev-parse *`
- `git grep *`
- `git blame *`
- `ng test --no-watch --include=*`
- `npx prettier --check *`
- `node --check *`
- `node packages/sdd-kit/src/cloudflare-error-parser.mjs *`

## Tool Restrictions

- **Shell**: The `shell` tool is strictly prohibited.
- **Dev Tools**: Only the following tools are permitted via the `dev_tools` action:
  - `git_op`
  - `npm_run`
  - `ng_test`
  - `format_paths`
  - `node_check`
  - `parse_log`

## Angular MCP (глобальные правила `angular_*`)

Глобальные правила в `opencode.jsonc` (спека 28), действуют на все сессии и агентов:

- `angular_*` → `deny` по умолчанию.
- `allow` только на три инструмента чтения: `angular_search_documentation`,
  `angular_get_best_practices`, `angular_list_projects`.
- Пишущие инструменты MCP (`run_target`, `devserver_start`, `devserver_stop`,
  `devserver_wait_for_build`, `onpush_zoneless_migration`, `ai_tutor`) агентам запрещены.
- Сервер запускается с `--read-only` — это первая линия защиты; правила выше — вторая.

Подразделы агентов выше этих правил не меняют: frontmatter `.opencode/agents/*.md`
allow на `angular_*` не содержит.
