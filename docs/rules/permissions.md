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

Ни правок, ни команд: разрешён только вызов субагентов `sdd-*` (сам себя не вызывает).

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

## General Restrictions

- **Dependencies & CI**: Do not modify dependency versions, the lock file, or CI configurations without a specific task.
- **Test Integrity**: Do not delete or weaken existing tests.
- **Scope**: Do not add features not requested or expand the scope beyond the "Out of Scope" section in the specification.

## Tool Restrictions

- **Shell**: The `shell` tool is strictly prohibited.
- **Dev Tools**: Only the following tools are permitted via the `dev_tools` action:
  - `git_op`
  - `npm_run`
  - `ng_test`
  - `format_paths`
  - `node_check`
  - `parse_log`
