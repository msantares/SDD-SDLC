---
id: 020-full-restructure
status: implemented
---

# Задачи 020

- [x] 1. Создать npm workspaces: `apps/web` и `packages/sdd-kit` со своими `package.json` (AC-1).
- [x] 2. Перенести Angular-приложение в `apps/web`, настроить `angular.json`, tsconfig и импорты (AC-1).
- [x] 3. Разложить приложение по слоям `app`, `entities`, `features`, `shared` и правилам ESLint (AC-6).
- [x] 4. Перенести скрипты, gatekeeper, шаблоны и baseline в `packages/sdd-kit` (AC-1, AC-3).
- [x] 5. Перенести мета-тесты в `packages/sdd-kit/tests/<spec-id>/` и добавить `vitest.config.ts` (AC-2).
- [x] 6. Убрать `specs/000-template`, создать шаблоны в `packages/sdd-kit/templates/spec/` (AC-3).
- [x] 7. Добавить генераторы `specs:index` и `traceability`, сгенерировать артефакты (AC-4).
- [x] 8. Оформить ADR в `docs/adr/` (AC-5).
- [x] 9. Обновить права агентов, команды, регламент, правила и README (AC-7).
- [x] 10. Обновить CI, `.gitignore`, baseline и прогнать `npm run verify` (AC-7).
