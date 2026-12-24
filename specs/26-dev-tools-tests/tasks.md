---
id: 26-dev-tools-tests
---

# Задачи 26

Порядок существенен: задачи 1–2 (red-фаза) до правок, задача 3 (вынос модуля) до задачи 4
(подключение в плагине), задача 6 (baseline) после всех правок тестовых файлов.

- [x] 1. Написать мета-тесты `packages/sdd-kit/tests/26-dev-tools-tests/dev-tools-guard.spec.ts` с объявлением `// spec: 26-dev-tools-tests`: импорт `packages/sdd-kit/src/dev-tools-guard.mjs` без `@opencode/plugin` и отсутствие копий функций в `.opencode/plugins/dev-tools.ts` (AC-1); `resolveInsideProject` (AC-2); `isSafeArg` (AC-3); `GIT_FORBIDDEN_ARGS` (AC-4); `truncate` (AC-5). Красная фаза.
- [x] 2. Написать мета-тест, что плагин импортирует guard-модуль и не содержит собственных объявлений `function isSafeArg`, `function resolveInsideProject`, `const GIT_FORBIDDEN_ARGS`, `const SHELL_METACHARS` (AC-1). Красная фаза.
- [x] 3. Создать `packages/sdd-kit/src/dev-tools-guard.mjs` и перенести в него без изменения поведения: `MAX_OUTPUT`, `GIT_SUBCOMMANDS`, `GIT_FORBIDDEN_ARGS`, `SHELL_METACHARS`, `truncate` (`dev-tools.ts:63-71`), `isSafeArg` (`:140-145`), `resolveInsideProject` (`:147-152`), `asStringArray` (`:154-156`) (AC-1, AC-2, AC-3, AC-4, AC-5).
- [x] 4. В `.opencode/plugins/dev-tools.ts` заменить перенесённые объявления импортом из `../../packages/sdd-kit/src/dev-tools-guard.mjs`; `findOnPath`, раннеры, `Plugin.define` и обработчики инструментов оставить без изменений (AC-1).
- [x] 5. Проверить, что `docs/rules/dev_tools.md` не перечисляет файлы плагина с устаревшими строками; при необходимости добавить ссылку на guard-модуль (AC-1).
- [x] 6. Пересобрать `packages/sdd-kit/test-count-baseline.json` командой `npm run test:count` и убедиться, что `checkTestCountBaseline` падает при уменьшении числа тестов (скрипта `test:count:check` в `package.json` нет) (AC-6).
- [x] 7. Прогнать `npm run verify`, `npm run test:sdd`, `npm run format:check`; убедиться, что мета-тесты 002, 007, 012, 013, 016, 019, 020, 021 зелёные и число их тестов не уменьшилось (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6).
- [x] 8. Проверить плагин в рантайме OpenCode: запустить сессию и вызвать `git_op` и `npm_run`, убедиться, что импорт `.mjs` из `.ts` работает (AC-1, AC-6).
