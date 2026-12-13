---
id: 005
status: approved
---

# План реализации 005 (CI/CD workflow)

## Архитектурное решение

Спека описывает **автоматизированный** CI/CD workflow Git с полной автоматизацией через `.github/workflows/ci.yml`:

### Триггеры workflow:

1. **Push на `main`** → автоматически запускает jobs `quality`, `unit`, `e2e`, `build`, затем `deploy`
2. **Pull request** → автоматически запускает job `quality` для линтинга и проверки спецификаций
3. **Workflow dispatch** → ручное запускание всех CI jobs

### Логика ci.yml:

```yaml
jobs:
  quality: параллельный checkout, install, spec:check, lint, format
  unit: checkout, install, test:ci с coverage-артефактом
  e2e: checkout, install, Playwright install, e2e run, playwright report
  build: checkout, install, build, upload dist артефакт
  deploy: wait для quality/unit/e2e/build, then Cloudflare Pages deploy при push main
```

### CODEOWNERS:

- Существующий в `.github/CODEOWNERS` автоматически регулирует review и merge по спецификациям
- Назначаются владельцы кода автоматически при создании PR

## Затрагиваемые файлы

- `specs/005-sdlc-workflow/spec.md` — регламент workflow и критерии приёмки (status: approved)
- `specs/005-sdlc-workflow/plan.md` — этот план.
- `specs/005-sdlc-workflow/tasks.md` — атомарные задачи под каждый AC (соответствие статусу approved)
- `.github/CODEOWNERS` — существующий артефакт, регулирует review и merge по спецификациям
- `.github/workflows/ci.yml` — основной CI workflow с jobs `quality`, `unit`, `e2e`, `build`, `deploy`

## Данные и контракты

- Формат коммита: `feat(spec): implement NNN-name` (рекомендуется в commit message)
- Формат ветки: `feature/NNN-title` (утверждён в spec.md)
- Целевая ветка мерджа: `main`
- Команда верификации: `npm run verify`
- CI workflow: jobs `quality`, `unit`, `e2e`, `build` выполняются параллельно; `deploy` требует completion всех предыдущих через `needs:` и срабатывает только при push на `main`

## Риски и откаты

- **Риск:** ветка названа не по регламенту → ослабляется связь со спекой. **Снижение:** формат `feature/NNN-title` зафиксирован в spec.md.
- **Риск:** commit без предварительной верификации попадёт в историю. **Снижение:** job `quality` требует `npm run verify`.
- **Риск:** CI jobs не дожидаются completion перед deploy. **Снижение:** job `deploy` имеет `needs: [quality, unit, e2e, build]` и блокирует merge до зелёного результата всех предыдущих jobs.
- **Риск:** ветка остаётся после неудачного merge. **Снижение:** GitHub branch protection rules с настройкой `auto-delete after merge`.
- **Откат:** изменения изолированы в ветке; откат — создание нового PR с исправлениями или удаление ветки без мерджа.

## План тестирования

- **Unit:** нет — workflow не содержит прикладного кода Angular. Покрытие критериев приёмки — через `npm run verify` и проверку ci.yml.
- **E2E:** нет — CI pipeline не меняет интерфейс, только автоматизацию процессов.
- **Проверка спеки:** `npm run spec:check` должен пройти без ошибок для статуса `approved` → `implemented`.
- **Интеграция:** тестирование workflow через GitHub Actions — локально невозможно, требуется CI.

## Статус выполнения

- [x] AC-1: Jobs запускаются при push на ветку
- [x] AC-2: Job deploy срабатывает после completion всех предыдущих
- [x] AC-3: Job quality запускается при pull_request
- [x] AC-4: Workflow dispatch активирует все CI jobs вручную
- [x] AC-5: Coverage отчёты сохраняются в артефакт
- [x] AC-6: Build собирает production в dist/
- [x] AC-7: Deploy применяется на Cloudflare Pages при push main
- [x] AC-8: Workflow завершается с green/red статусом или отменяется (cancel-in-progress)
