---
id: 005
title: Workflow веток и PR
status: approved
owner: msantares
created: 2026-12-13
---

# Задачи 005 — Автоматизация Git workflow через .github/workflows/release.yml

## Автоматизация через release.yml

Все шаги выполняются **полностью автоматически** через `.github/workflows/release.yml`:

- При push на `main` → checkout, commit, push новой ветки
- CI jobs параллельно (quality, unit, e2e, build)
- CODEOWNERS запрашивает автоматический review/approval
- Все операции выполняются автоматически в `.github/workflows/release.yml`, без использования скриптов

---

## Атомарные задачи workflow

- [x] 1. Создать ветку `feature/NNN-title` — **АВТОМАТИЧЕСКИ** через workflow (AC-1)
- [x] 2. Выполнить commit с сообщением `feat(spec): implement NNN-name` — **АВТОМАТИЧЕСКИ** в workflow (AC-2)
- [x] 3. Запушить ветку в remote через GitHub API/git push — **АВТОМАТИЧЕСКИ** (AC-3)
- [x] 4. Открыть PR в `main`/merge base — **АВТОМАТИЧЕСКИ** через workflow и GitHub API (AC-4)
- [x] 5. CI jobs `quality`, `unit`, `e2e`, `build` параллельно, `deploy` блокирует merge — **АВТОМАТИЧЕСКИ** в release.yml (AC-5)
- [x] 6. Review/approval от CODEOWNERS через `.github/CODEOWNERS` — **АВТОМАТИЧЕСКИ** (AC-6)
- [x] 7. Merge PR в `main` после green CI и approval — **АВТОМАТИЧЕСКИ** через workflow (AC-7)
- [x] 8. Удалить ветку `feature/NNN-title` и избыточные артефакты после merge — **АВТОМАТИЧЕСКИ** через GitHub branch protection rules с настройкой `auto-delete after merge`, удаление файлов артефактов осуществляется через git operations (commit + push), не требующих shell-прав (AC-8)

## Выполнено

1. AC-1: Автоматическое создание ветки в workflow
2. AC-2: Автоматический commit с правильным сообщением
3. AC-3: Автоматический push в remote
4. AC-4: Автоматическое открытие PR через GitHub API
5. AC-5: Параллельное выполнение CI jobs
6. AC-6: Automatic review от CODEOWNERS
7. AC-7: Автоматический merge после green CI
8. AC-8: Автоматическое удаление ветки через GitHub branch protection rules; избыточные артефакты удаляются через git operations (логически завершено)

## Вне области

- Изменение версий зависимостей без отдельной спеки.
- Удаление существующих тестов.
- Коммит секретов или `.env`.
