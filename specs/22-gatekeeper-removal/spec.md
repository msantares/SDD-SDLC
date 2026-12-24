---
id: 22-gatekeeper-removal
title: Один гейт: снятие дублирующего gatekeeper и чистка CI
status: implemented
owner: msantares
created: 2026-12-23
---

# 22 — Один гейт: снятие дублирующего gatekeeper и чистка CI

## Контекст

В репозитории два контура гейтинга, и второй конфликтует с первым и с самим SDD-конвейером.

Факты (проверено чтением файлов и запуском `npm run test:sdd`):

- `.github/workflows/gatekeeper.yml:30-31` на каждом PR с изменениями `specs/**` запускает
  `packages/sdd-kit/gatekeeper/check-tasks.sh` и `check-verify.sh`.
- `packages/sdd-kit/gatekeeper/check-verify.sh:5-11` требует файл `.verify_success`. Его не
  создаёт ни один workflow (`ci.yml`, `cloudflare-pages.yml`, `gatekeeper.yml` прочитаны целиком),
  и его нет в репозитории (`git ls-files` пуст). Значит job `gatekeeper` падает всегда.
- `check-tasks.sh:14-19` требует отсутствия `- [ ]` во всех `tasks.md`. Открытые задачи есть в
  `specs/12-fix-sdd-gate-errors/tasks.md:8-9` и `specs/16-normalize-spec-numbering/tasks.md:17` —
  это штатное состояние конвейера («одна задача за раз», `.opencode/skills/sdd/SKILL.md:14`),
  а не дефект.
- `check-tasks.sh:21-48` требует поле `Test_Reference` в каждой задаче. Правила нет ни в
  `SKILL.md`, ни в шаблоне `packages/sdd-kit/templates/spec/tasks.md`, ни в
  `packages/sdd-kit/src/sdd-gate.mjs`. В `specs/15-tdd-lifecycle-guard/tasks.md:11-15` стоит
  `Test_Reference: [TBD]` — правило обходится заглушкой.
- `check-spec.sh:21-24` требует `status: approved` для любой изменённой спеки, тогда как статус
  `approved` сейчас у 3 спек из 21, у 18 — `implemented`.
- Preview-деплой на PR описан дважды: `.github/workflows/ci.yml:162-192` и
  `.github/workflows/cloudflare-pages.yml:14-44`; ветка берётся из разных источников
  (`github.ref_name` против `vars.CLOUDFLARE_BRANCH`).
- `npm run verify` в CI запускает только `cloudflare-pages.yml:46-47`.
- `packages/sdd-kit/src/verify-with-cloudflare.mjs` не упомянут ни в `package.json` (scripts),
  ни в workflow.
- Версии: `ci.yml:17` и `.nvmrc` — `26.15.0`, `gatekeeper.yml:21` — `'22'`; `gatekeeper.yml:14,19`
  использует `actions/*@v4`, остальные workflow — `@v7`.
- Мета-тесты `packages/sdd-kit/tests/10-gatekeeping-automation/` (11 тестов) вызывают bash-скрипты
  через `spawnSync` с поиском Git Bash (`gatekeeper-scripts.spec.ts:20-37`).
- `checkAcTestLinks` в `packages/sdd-kit/src/sdd-gate.mjs:556-563` требует, чтобы каждый AC любой
  спеки был упомянут в названии теста, **без учёта статуса**. draft-спека 22-26 без тестов давала
  36 ошибок «AC-N не упомянут ни в одном тесте» и красила `npm run sdd:gate`, хотя тесты red-фазы
  пишутся только после `approved` (это и есть предмет спеки 24).
- Единственная фикстура мета-теста, где `status: draft` совмещается с тестовым файлом, —
  `packages/sdd-kit/tests/7-test-quality-gates/test-quality-gates.spec.ts:52`. Её тест AC-1
  (`:81-83`) проверяет правило покрытия и ломался бы при освобождении draft без правки фикстуры.

## Зачем

Оставить один предсказуемый гейт вместо двух конфликтующих. Сейчас CI содержит job, который
падает всегда, и правило, которого нет в регламенте. Агенты и разработчики учатся игнорировать
красный CI — это обесценивает остальные проверки и ломает детерминизм TDD/SDD-цикла.

## Критерии приёмки

- **AC-1.** Дано репозиторий, когда ищут второй контур гейтинга, тогда каталога
  `packages/sdd-kit/gatekeeper/` и файла `.github/workflows/gatekeeper.yml` нет, а правила
  процесса проверяются `npm run spec:check` и `npm run sdd:gate`.
- **AC-2.** Дано PR с изменениями `specs/**`, когда запускается CI, тогда ни один job не требует
  файл `.verify_success` и ни один не падает из-за открытых задач `- [ ]` в `tasks.md`.
- **AC-3.** Дано `npm run verify`, когда CI обрабатывает PR, тогда команда запускается в
  `.github/workflows/ci.yml`, а не только в workflow, который удаляется.
- **AC-4.** Дано preview-деплой на PR, когда он описан в workflow, тогда он существует ровно в
  одном месте — `.github/workflows/ci.yml`, а `.github/workflows/cloudflare-pages.yml` удалён.
- **AC-5.** Дано `packages/sdd-kit/src/verify-with-cloudflare.mjs`, когда ищут его упоминания,
  тогда файл удалён, а ссылок на него в репозитории нет.
- **AC-6.** Дано workflow, когда они открываются, тогда все используют одну версию Node
  (`26.15.0`, как в `.nvmrc`) и одну мажорную версию `actions/checkout` и `actions/setup-node`
  (`v7`).
- **AC-7.** Дано `packages/sdd-kit/tests/10-gatekeeping-automation/`, когда запускается
  `npm run test:sdd`, тогда тесты не вызывают bash-скрипты: каталог удалён вместе со скриптами,
  а `packages/sdd-kit/test-count-baseline.json` пересобран `npm run test:count`.
- **AC-8.** Дано `specs/10-gatekeeping-automation/spec.md`, когда спека 22 закрыта, тогда её
  статус — `archived`, а в тексте зафиксировано, какие AC замещены `spec:check`, `sdd:gate` и CI,
  а какие сняты.
- **AC-9.** Дано спека со статусом `draft` или `archived`, когда выполняется `npm run sdd:gate`,
  тогда её AC не требуют упоминания в тестах, а для остальных статусов (`review`, `approved`,
  `implemented`) требование сохраняется. Освобождение `draft` действует сразу: мета-тесты
  проверяют на фикстуре, что `approved` без тестов по-прежнему даёт ошибку, а `draft` — нет.

## Вне области

- Изменение правил `spec:check` и `sdd:gate`, кроме пропуска проверки AC↔тест для `draft` и
  `archived` (AC-9).
- Изменение продукта: `apps/web/**`, e2e-сценарии.
- Перенос проверок качества кода (линтер, тесты, сборка) в gatekeeper — они остаются в шагах CI.
- Изменение `engines` в `package.json` и версий зависимостей.
- Механизм подтверждения успешного `verify` через артефакт-маркер: решение снято вместе с
  gatekeeper, `verify` заменяется прямым запуском в CI (AC-3).
- Переписывание текстов исторических спек 001–021: они остаются записями о прошлых решениях.

## Открытые вопросы

- [ ] Подтвердить снятие правила `Test_Reference` (AC-5 спеки 10): связь AC↔тест остаётся только
      через объявление `// spec:` и AC-метку в названии теста (`packages/sdd-kit/src/spec-parse.mjs`).
- [ ] Подтвердить, что `npm run verify` в CI достаточно запускать в одном job, а не дублировать.
