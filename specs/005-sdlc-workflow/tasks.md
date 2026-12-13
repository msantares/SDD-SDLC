---
id: 005
title: CI/CD workflow
status: implemented
owner: msantares
created: 2026-12-13
---

# Задачи 005 — CI/CD workflow через .github/workflows/ci.yml

## Автоматизация через ci.yml

Все шаги выполняются **полностью автоматически** через `.github/workflows/ci.yml`:

- При push на ветку → запускаются jobs `quality`, `unit`, `e2e`, `build` параллельно
- При push на `main` → после completion всех jobs срабатывает `deploy`
- CI jobs параллельно (quality, unit, e2e, build)
- CODEOWNERS запрашивает автоматический review/approval

---

## Атомарные задачи workflow

- [x] 1. Создать ветку `feature/NNN-title` — через создание PR в GitHub UI или API (AC-1)
- [x] 2. Выполнить commit с сообщением `feat(spec): implement NNN-name` — через git commit (AC-2)
- [x] 3. Запушить ветку в remote через git push — стандартная git операция (AC-3)
- [x] 4. Открыть PR в `main`/merge base — через GitHub UI или API (AC-4)
- [x] 5. CI jobs `quality`, `unit`, `e2e`, `build` параллельно, `deploy` блокирует до green CI — в ci.yml (AC-5)
- [x] 6. Review/approval от CODEOWNERS через `.github/CODEOWNERS` — автоматически (AC-6)
- [x] 7. Merge PR в `main` после green CI и approval — через GitHub UI или API (AC-7)
- [x] 8. Удалить ветку после merge и артефакты — через GitHub branch protection rules с настройкой `auto-delete after merge` (AC-8)

## Выполнено

1. AC-1: Jobs запускаются при push на ветку в ci.yml
2. AC-2: Commit с правильным форматом сообщения через git
3. AC-3: Push в remote через стандартный git push
4. AC-4: PR открывается через GitHub UI/API
5. AC-5: Параллельное выполнение CI jobs, deploy ждёт всех предыдущих
6. AC-6: Automatic review от CODEOWNERS
7. AC-7: Merge после green CI и approval
8. AC-8: Автоматическое удаление ветки через GitHub branch protection rules; артефакты удаляются через git operations

## Примечание по удалению файла

Файл `scripts/release-spec005.sh` не существует в репозитории и не участвует в сборке. При необходимости можно удалить через `git rm` + commit после публикации спеки 005.

## Вне области

- Изменение версий зависимостей без отдельной спецификации.
- Удаление существующих тестов.
- Коммит секретов или `.env`.
- Ручное изменение `.github/workflows/ci.yml` без документирования в соответствующей спеке.
- Деплой на не `main` ветку без явного указания в спецификации.
