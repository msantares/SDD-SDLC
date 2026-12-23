---
id: 4-agent-model
title: Права субагентов и защита гейта от самозащиты
status: implemented
owner: sdd-specialist
created: 2026-12-12
---

# 004 — Права субагентов и защита гейта от самозащиты

## Контекст

В проекте `angular22-sdd-lab` используется Spec-Driven Development с AI-агентами. Субагент `sdd-impl` имеет права редактирования файлов в `scripts/**`, `.opencode/**`, `AGENTS.md`, `package.json`. Гейт `scripts/sdd-gate.mjs` проверяет соответствие `AGENTS.md` и `SKILL.md`, но может быть отредактирован самим `sdd-impl`, что создаёт риск самозащиты (агент изменяет гейт, отключая проверки).

## Зачем

Документировать модель прав агентов, предложить механизмы защиты гейта (CODEOWNERS, разделение агента по типу задачи), зафиксировать поведение CI/CD. Защита от самозащиты — приоритетная задача для обеспечения целостности процесса SDD.

## Критерии приёмки

- **AC-1.** В `AGENTS.md` отсутствуют разделы «Жёсткий порядок работы» и «Definition of Done», есть ссылка на `.opencode/skills/sdd/SKILL.md`; правила Angular вынесены в `docs/rules/angular.md` (см. спеку 11-modular-documentation), поэтому в `AGENTS.md` их блока нет.
- **AC-2.** В `docs/rules/workflow.md` в блоке «Команды» есть `npm run sdd:gate`, а «Цепочка verify» содержит точную цепочку (`spec:check && sdd:gate && lint && test:ci && build`); `format:check` и e2e явно исключены из verify. (Блоки «Команды» и «Цепочка verify» вынесены из `AGENTS.md` в `docs/rules/workflow.md` спекой 11-modular-documentation.)
- **AC-3.** В `AGENTS.md` не используется `any`, все публичные API имеют явные типы.
- **AC-4.** В `SKILL.md` есть раздел «Формат tasks.md» с правилом непрерывного `[x]` и диапазонами AC-2…AC-6 / AC-2-AC-6.
- **AC-5.** В `AGENTS.md` нет заголовков Definition of Done, а DoD совпадает с SKILL.md (ссылка на sdd-spec для обновления статусов).
- **AC-6.** В `specs/4-agent-model/spec.md` перечислены все агенты и их права (`edit/shell`) из metadata в формате таблицы.
- **AC-7.** В `.github/CODEOWNERS` есть правила для `scripts/`, `.opencode/`, `AGENTS.md`, `package.json`. Обязательность ревью задаётся branch protection rules платформы и не может быть выражена в файле CODEOWNERS, поэтому в тесте проверяется только наличие правил по путям.
- **AC-8.** В `specs/4-agent-model/spec.md` описаны сценарии защиты гейта от правок (CODEOWNERS, разделение sdd-impl на продукт/инфраструктуру, текстовое правило).
- **AC-9.** В `.github/workflows/ci.yml` e2e job стоит после unit и запускается независимо в CI, а не только внутри verify.
- **AC-10.** В `.opencode/skills/sdd/SKILL.md` есть раздел «Стоп-условия и эскалация» после «Инварианты» с тремя правилами и триггерами эскалации.
- **AC-11.** Раздел «Стоп-условия и эскалация» определён в `SKILL.md`; `docs/rules/workflow.md` ссылается на `SKILL.md` как на источник регламента и не пересказывает этот раздел; `AGENTS.md` его не дублирует. (Блок «Чего не делать» из `AGENTS.md` удалён спекой 11-modular-documentation, регламент живёт в `SKILL.md`.)

## Вне области

- Пересмотр прав `sdd-verify` / `sdd-review` без задачи.
- Изменение логики `npm run sdd:gate`.
- Расширение списка агентов без metadata в `specs/`.

## Открытые вопросы

— все вопросы решены, спека реализована. Тесты для AC-6..AC-9 требуют интеграционных проверок (модели прав и CI).
