---
id: 020-full-restructure
status: implemented
---

# План реализации 020

## Архитектурное решение

- **Два контура.** `apps/web` — Angular-приложение (Angular 22, standalone, signals, zoneless). `packages/sdd-kit` — SDD-тулинг: валидаторы, гейты, генераторы, шаблоны, bash-gatekeeper и мета-тесты. Корневой `package.json` — npm workspaces и фасадные npm-скрипты.
- **Мета-тесты отдельно от приложения.** Тесты тулинга лежат в `packages/sdd-kit/tests/<spec-id>/` и запускаются своим `vitest.config.ts`. `ng test` видит только `apps/web/src/**/*.spec.ts`.
- **Spec-kit модель.** `specs/NNN-slug/` содержит обязательные `spec.md`, `plan.md`, `tasks.md` и опциональные `research.md`, `data-model.md`, `quickstart.md`, `contracts/`. Шаблоны — в `packages/sdd-kit/templates/spec/`. Индекс `specs/README.md` и матрица `reports/traceability.md` генерируются.
- **Feature-sliced / DDD-lite.** В `apps/web/src/app/`: `app/` (оболочка и роутинг), `entities/task/model` и `entities/task/state`, `features/task-board/ui`, `shared/` для переиспользуемого. Границы импортов задаются правилами ESLint.
- **ADR.** Решение и его последствия зафиксированы в `docs/adr/0001-two-contours-spec-kit.md`.

## Затрагиваемые файлы

- `apps/web/` — перенесённое приложение и его конфиги (`tsconfig.app.json`, `tsconfig.spec.json`, `vitest.stryker.config.ts`).
- `packages/sdd-kit/` — скрипты, шаблоны, тесты, `test-count-baseline.json`.
- `specs/020-full-restructure/` — эта спека (пример spec-kit структуры).
- `docs/adr/0001-two-contours-spec-kit.md`, `docs/SIGNAL_TEST_STYLE_GUIDE.md`.
- `.opencode/agents/*.md`, `.opencode/commands/*.md`, `.opencode/skills/sdd/SKILL.md`.
- `AGENTS.md`, `README.md`, `docs/rules/*.md`.
- `angular.json`, `package.json`, `eslint.config.mjs`, `stryker.config.json`, `playwright.config.ts`, `.gitignore`, `.prettierignore`.
- `.github/workflows/ci.yml`, `.github/workflows/gatekeeper.yml`, `.github/CODEOWNERS`, `.github/copilot-instructions.md`.

## Данные и контракты

- npm-скрипты: `test` (приложение), `test:ci` (приложение + coverage), `test:sdd` (тулинг), `spec:check`, `sdd:gate`, `specs:index`, `traceability`, `test:count`, `verify`.
- Цепочка `verify`: `spec:check` → `sdd:gate` → `lint` → `test:ci` → `test:sdd` → `build`.
- Контракт тестового файла: `// spec: NNN-slug` в первых 20 строках и `AC-N` в названии теста. Связь «одна спека — любое число файлов, один файл — одна спека» сохраняется.
- Baseline тестов: `packages/sdd-kit/test-count-baseline.json`, пути относительно корня репозитория.

## Риски и откаты

- Риск: переезд ломает пути в гейтах и мета-тестах. Снижение: пути централизованы в `packages/sdd-kit/src/*.mjs`, тесты обновлены вместе с переносом.
- Риск: npm workspaces требуют обновления lock-файла. Снижение: зависимости распределены по пакетам, hoisting, проверка `npm ci`.
- Риск: исторические спеки 001–019 ссылаются на старые пути. Снижение: они остаются историческими записями; актуальные правила и README описывают новую структуру.
- Откат: revert коммита реструктуризации; поведение приложения не меняется.

## План тестирования

- Unit приложения: `apps/web/src/app/entities/task/state/task-store.spec.ts`, `apps/web/src/app/features/task-board/ui/task-board.spec.ts`.
- E2E: `e2e/001-task-board/task-board.spec.ts`.
- Мета-тесты тулинга: `packages/sdd-kit/tests/**/*.spec.ts`, включая `020-full-restructure/structure.spec.ts` на критерии этой спеки.
- Полный прогон: `npm run verify`, `npm run format:check`, `npm run e2e`.
