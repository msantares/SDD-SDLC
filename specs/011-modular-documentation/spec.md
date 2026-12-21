// spec: 011-modular-documentation
// spec: 011-modular-documentation
---

id: 011-modular-documentation
title: Refactoring Project Documentation to Modular Structure
status: implemented
owner: sdd-spec
created: 2026-12-18
---

# 011 — Refactoring Project Documentation to Modular Structure

## Контекст

Текущий файл `AGENTS.md` содержит смешанную информацию: общие правила проекта, права доступа, описание инструментов, технологические стандарты (Angular, TypeScript, Testing) и описание рабочих процессов. Это затрудняет точечную подачу контекста агентам.

## Зачем

Рефакторинг документации необходим для реализации стратегии Context Injection. Модульная структура позволит подавать субагентам только релевантные правила (например, только правила Angular для задач по UI), что снизит "Attention Dilution" и повысит точность выполнения задач.

## Критерии приёмки

- AC-1: Создан файл `docs/rules/permissions.md` из раздела «Разграничение прав доступа» и «Ограничения» в `AGENTS.md`.
- AC-2: Создан файл `docs/rules/angular.md` из разделов «Стек и версии» (Angular) и «Правила Angular» в `AGENTS.md`.
- AC-3: Создан файл `docs/rules/typescript.md` из раздела «Правила TypeScript» в `AGENTS.md`.
- AC-4: Создан файл `docs/rules/testing.md` из раздела «Тесты» в `AGENTS.md`.
- AC-5: Создан файл `docs/rules/workflow.md` из разделов «Регламент SDD-процесса», «Команды» и «Цепочка verify» в `AGENTS.md`.
- AC-6: Создан файл `docs/rules/dev_tools.md` из раздела «Инструменты вместо shell» в `AGENTS.md`.
- AC-7: Обновлен файл `AGENTS.md`: удалены инструкции, оставлены роли и добавлена «Knowledge Map».
- AC-8: Проверено наличие всех файлов в `docs/rules/`.
- AC-9: Проверка `npm run verify` проходит успешно.

## Вне области

- Изменение логики работы субагентов.
- Изменение существующих функциональных требований продукта.
- Изменение версий зависимостей или конфигурации CI.

## Открытые вопросы

- Нужно ли сохранять раздел «Что это за проект» в `AGENTS.md` или его тоже следует вынести в отдельный модуль? (Пока оставляю в рамках задачи: удалить всё, кроме ролей).
