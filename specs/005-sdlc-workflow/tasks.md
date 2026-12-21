---
id: 005
title: CI/CD workflow
status: implemented
owner: msantares
created: 2026-12-13
---

# Задачи 005 — CI/CD workflow через .github/workflows/ci.yml

Все шаги выполняются **полностью автоматически** через `.github/workflows/ci.yml`:

- При push на ветку → запускаются jobs `quality`, `unit`, `e2e`, `build` параллельно
- При push на `main` → после completion всех jobs срабатывает `deploy`
- CI jobs параллельно (quality, unit, e2e, build)

---

## Атомарные задачи workflow

- [x] 1. Настройка параллельного запуска `quality`, `unit`, `e2e`, `build` при `push` (согласно AC-1). → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- [x] 2. Настройка `deploy` после успешного завершения всех предыдущих jobs (согласно AC-2). → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- [x] 3. Настройка запуска `quality` при событии `pull_request` (согласно AC-3). → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- [x] 4. Настройка запуска всех jobs при `workflow_dispatch` (согласно AC-4). → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- [x] 5. Настройка артефактов покрытия тестов (согласно AC-5). → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- [x] 6. Настройка пути сборки в `dist/` (согласно AC-6). → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- [x] 7. Настройка условий деплоя на `main` в Cloudflare Pages (согласно AC-7). → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- [x] 8. Настройка `cancel-in-progress: true` (согласно AC-8). → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- [x] 9. Запуск `npm run verify` и проверка отсутствия ошибок. → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8

## Выполнено

1. AC-1: Настройка параллельного запуска `quality`, `unit`, `e2e`, `build` при `push`
2. AC-2: Настройка `deploy` после успешного завершения всех предыдущих jobs
3. AC-3: Настройка запуска `quality` при событии `pull_request`
4. AC-4: Настройка запуска всех jobs при `workflow_dispatch`
5. AC-5: Настройка артефактов покрытия тестов
6. AC-6: Настройка пути сборки в `dist/`
7. AC-7: Настройка условий деплоя на `main` в Cloudflare Pages
8. AC-8: Настройка `cancel-in-progress: true`

## Вне области

- Изменение версий зависимостей без отдельной спецификации.
- Удаление существующих тестов.
- Коммит секретов или `.env`.
- Ручное изменение `.github/workflows/ci.yml` без документирования в соответствующей спеке.
- Деплой на не `main` ветку без явного указания в спецификации.
