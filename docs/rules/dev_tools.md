# Инструменты вместо shell

У SDD-агентов инструмент `shell` запрещён полностью (`shell: '*' → deny`, allow-правил на shell нет). Вместо него плагин `.opencode/plugins/dev-tools.ts` даёт инструменты, которые запускают команды без shell и проверяют пути.

## Список инструментов

- `git_op`: git: `subcommand` (`status`, `diff`, `log`, `show`, `blame`, `ls-files`, `rev-parse`, `grep`, `add`, `rm`, `branch`, `stash`) + `args` массивом, напр. `{"subcommand":"diff","args":["--stat"]}`. Деструктивные команды (`commit`, `push`, `reset`, `checkout`, `rebase`) и опасные опции (`--output`, `--ext-diff`, `--no-index`, `--exec`, `-O`) недоступны.
- `npm_run`: разрешённый npm-скрипт: `spec:check`, `sdd:gate`, `lint`, `lint:fix`, `test`, `test:ci`, `test:sdd`, `test:count`, `specs:index`, `traceability`, `build`, `format`, `format:check`, `e2e`, `verify`, `mutation`. Для `test`, `test:ci`, `lint`, `format`, `format:check` можно сузить `paths` (пути/глобы от корня проекта).
- `ng_test`: unit-тесты (vitest) для конкретных файлов: `files: ["apps/web/src/…/x.spec.ts"]` → `ng test --no-watch --include=…`.
- `format_paths`: prettier на конкретные пути: `paths: [...]`, `check: true` — только проверка (`--check`), иначе `--write`.
- `node_check`: синтаксис скрипта: `path: "packages/sdd-kit/src/x.mjs"` → `node --check`.
- `parse_log`: разбор лога через `packages/sdd-kit/src/cloudflare-error-parser.mjs`: ровно один из `path` (файл в проекте) или `text` (сырой текст лога).
- `task_brief`: бриф задачи: `spec` (имя каталога спеки), `task` (номер), опционально `files` (пути) → запускает `packages/sdd-kit/src/task-brief.mjs` и пишет `reports/briefs/<номер>-task-<N>.md`, возвращает путь к брифу.

## Ограничения

Чистые проверки безопасности (`isSafeArg`, `resolveInsideProject`, `GIT_FORBIDDEN_ARGS`, `truncate`, `asStringArray`) вынесены в `packages/sdd-kit/src/dev-tools-guard.mjs` и покрыты мета-тестами (`packages/sdd-kit/tests/26-dev-tools-tests/`). Плагин `.opencode/plugins/dev-tools.ts` только импортирует их.

- Пути — только относительно корня проекта; выход наружу отклоняется.
- В путях запрещены shell-метасимволы (`;&|$<>{}` и перевод строки) и опции, начинающиеся с `-`.
- Каждый вызов проверяется правами агента по отдельному action `dev_tools` (не `shell`) по строке команды вида `npm run …`, `git …`, `ng test --no-watch --include=…`, `npx prettier …`, `node --check …`, `node packages/sdd-kit/src/cloudflare-error-parser.mjs …`. Поэтому в frontmatter агента нужны `dev_tools '*' → deny` и allow-правила под эти префиксы; shell при этом остаётся полностью запрещён.

## Инструкции для встроенных агентов

Для встроенных агентов и ручных сессий `shell` (PowerShell 5.1, по умолчанию `ask`) остаётся: `&&`/`||` не поддерживаются, `echo … > файл` пишет UTF-16LE с BOM (используй `Set-Content -Encoding utf8` или `write`/`edit`), `bash -c '…'` — крайняя мера. Предпочитай встроенные инструменты (`read`, `edit`, `write`, `grep`, `glob`).
