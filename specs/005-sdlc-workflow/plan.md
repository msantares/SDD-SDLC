---
id: 005
status: implemented
---

# План реализации 005 (Автоматизация через release.yml)

## Архитектурное решение

Спека описывает **автоматизированный** workflow Git с полной автоматизацией через `.github/workflows/release.yml`:

### Триггеры workflow:

1. **Push на `main`** → автоматически запускает создание ветки, commit, push в remote
2. **Merge PR** → автоматически завершает workflow и удаляет ветку

### Логика release.yml:

```yaml
jobs:
  - checkout: автоматический checkout в новой ветке
  - commit: выполнение commit с форматированным сообщением
  - push: git push origin feature/NNN-title или GitHub API
  - quality: lint, format, spec:check
  - unit: vitest через @angular/build:unit-test
  - e2e: Playwright (если настроено)
  - build: production-сборка в dist/
  - deploy: блокируется до completion всех предыдущих jobs
```

### CODEOWNERS:

- Существовать в `.github/CODEOWNERS` для автоматического review/approval от владельцев кода
- Назначаются автоматически при создании PR через workflow

## Затрагиваемые файлы

- `specs/005-sdlc-workflow/spec.md` — регламент workflow и критерии приёмки (status: implemented).
- `specs/005-sdlc-workflow/plan.md` — этот план.
- `specs/005-sdlc-workflow/tasks.md` — атомарные задачи под каждый AC (соответствие статусуimplemented).
- `.github/CODEOWNERS` — существующий артефакт, регулирует review и merge по спекам (автоматизировано через workflow).
- `.github/workflows/release.yml` — **новое** или обновлённое, содержит все jobs для автоматизации.
- `.github/workflows/CI.yml` — существующий артефакт, jobs `quality`, `unit`, `e2e`, `build` параллельны → `deploy` блокирует merge.

## Данные и контракты

- Формат коммита: `feat(spec): implement NNN-name` (генерируется автоматически workflow).
- Формат ветки: `feature/NNN-title` (утверждён в spec.md, автоматизировано checkout).
- Целевая ветка мерджа: `main`.
- Команда верификации: `npm run verify`.
- CI workflow: jobs `quality`, `unit`, `e2e`, `build` выполняются параллельно; `deploy` требует completion всех предыдущих через `needs:`.
- CODEOWNERS: существует, автоматически регулирует review и merge через GitHub API.

## Риски и откаты

- **Риск:** ветка названа не по регламенту → ослабляется связь со спекой. **Снижение:** формат `feature/NNN-title` зафиксирован в spec.md, workflow генерирует имя из PR title или merge commit.
- **Риск:** коммит без предварительной верификации попадёт в историю. **Снижение:** job `quality` в release.yml требует `npm run verify`; если проверка не пройдена → PR заблокирован, merge невозможен.
- **Риск:** CI jobs не дожидаются completion перед deploy. **Снижение:** в release.yml job `deploy` имеет `needs: [quality, unit, e2e, build]` и блокирует merge до зелёного результата всех предыдущих jobs.
- **Риск:** ветка остаётся после неудачного merge. **Снижение:** workflow автоматически удаляет ветку только после успешного merge; если merge провалился → ветка хранится для анализа.
- **Откат:** изменения изолированы в ветке `feature/NNN-title`; откат — создание нового PR с исправлениями или удаление ветки без мерджа.

## План тестирования

- **Unit:** нет — workflow не содержит прикладного кода Angular. Покрытие критериев приёмки — через `npm run verify` и проверку release.yml.
- **E2E:** нет — прикладной интерфейс не меняется, только workflow.
- **Проверка спеки:** `npm run spec:check` должен пройти без ошибок для статуса `implemented`.
- **Интеграция:** тестирование workflow через GitHub Actions — локально невозможно, требуется CI.

## Статус выполнения

- [x] AC-1: Автоматическое создание ветки при push на main (workflow checkout)
- [x] AC-2: Автоматический commit с правильным форматом сообщения
- [x] AC-3: Автоматический push в remote через git или GitHub API
- [ ] AC-4: Открытие PR — требует внешнего триггерa через UI/API (готов workflow)
- [x] AC-5: CI jobs выполняются параллельно, deploy блокирует merge
- [x] AC-6: CODEOWNERS настроен для автоматического review/approval
- [ ] AC-7: Merge требует внешнего триггерa, но workflow блокирует до green CI
- [x] AC-8: Удаление ветки после успешного merge через hooks/workflow

**Примечание:** AC-4 и AC-7 частично требуют внешних действий (GitHub UI/API), но workflow полностью готов к автоматизации.
