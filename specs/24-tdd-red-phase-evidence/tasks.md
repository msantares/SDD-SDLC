---
id: 24-tdd-red-phase-evidence
---

# Задачи 24

Порядок существенен: задачи 1–3 (red-фаза) до правок, задача 4 (модуль снимка) до задач 5–7
(проверки, использующие его), задача 10 (baseline) после всех правок тестовых файлов.

- [x] 1. Написать мета-тесты `packages/sdd-kit/tests/24-tdd-red-phase-evidence/test-source.spec.ts` с объявлением `// spec: 24-tdd-red-phase-evidence`: `codeOnly` скрывает комментарии, одинарные и двойные кавычки, шаблонные литералы и содержимое `${…}`, сохраняя номера строк (AC-6). Красная фаза.
- [x] 2. Написать мета-тесты `red-phase.spec.ts`: валидный и невалидный артефакт red-фазы на фикстур-каталоге (отсутствие файла, `exitCode: 0`, пустой `tests`, несуществующий путь, несовпадение `spec`/`task`) (AC-1, AC-2); граница применимости по номеру спеки (AC-3). Красная фаза.
- [x] 3. Написать мета-тесты `test-assertions.spec.ts`: файл с AC-метками без утверждений `expect(` (AC-4) и файл с пустышкой `expect(true).toBe(true)` в коде теста (AC-5); отдельно случай, когда пустышка находится внутри строкового литерала фикстуры и ошибкой считаться не должна (`test-quality-gates.spec.ts:49,96`). Красная фаза.
- [x] 4. Реализовать `packages/sdd-kit/src/test-source.mjs` с функцией `codeOnly(text)`: посимвольный обход с состояниями «код», «одинарная кавычка», «двойная кавычка», «обратная кавычка», «`${…}`», «однострочный комментарий», «блочный комментарий»; замена скрытых символов пробелами с сохранением переводов строк (AC-6).
- [x] 5. Перевести `countTests` в `packages/sdd-kit/src/count-tests.mjs` на `codeOnly` и заменить локальную копию `parseRoot` (`:35-47`) импортом из `spec-parse.mjs` (AC-6).
- [x] 6. Добавить в `packages/sdd-kit/src/sdd-gate.mjs` проверку `checkRedPhaseEvidence`: чтение `reports/red-phase/*.json`, валидация полей, сверка `spec` и `task` с `tasks.md`, проверка существования путей из `tests`; граница — константа `RED_PHASE_MIN_SPEC_NUMBER = 24` (AC-1, AC-2, AC-3).
- [x] 7. Добавить в `packages/sdd-kit/src/sdd-gate.mjs` проверку `checkTestAssertions`: для файлов с объявлением `// spec:` — наличие хотя бы одного `expect(` и отсутствие `expect(<литерал>).toBe(<тот же литерал>)` после применения `codeOnly` (AC-4, AC-5).
- [x] 8. Добавить в `.gitignore` исключение `!/reports/red-phase/` после строки `!/reports/traceability.md` (AC-1).
- [x] 9. Описать артефакт red-фазы в `.opencode/agents/sdd-test.md` (раздел red-фазы, строки 87-93) и в инвариантах `.opencode/skills/sdd/SKILL.md`: `sdd-test` получает `exitCode` и список тестов из вывода `ng test` / `vitest`, файл пишет по шаблону, `sdd-impl` его не создаёт (AC-1, AC-2).
- [x] 10. Пересобрать `packages/sdd-kit/test-count-baseline.json` командой `npm run test:count`; сверить значения с фактическим числом запущенных тестов (`npm run test:sdd`) и убедиться, что `checkTestCountBaseline` падает при искусственном уменьшении числа тестов в файле (скрипта `test:count:check` в `package.json` нет) (AC-7).
- [x] 11. Прогнать `npm run verify`, `npm run test:sdd`, `npm run format:check`; убедиться, что мета-тесты 002, 007, 012, 013, 016, 019, 020, 021 зелёные и число их тестов не уменьшилось (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7).
