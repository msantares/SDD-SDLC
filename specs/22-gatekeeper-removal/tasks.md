---
id: 22-gatekeeper-removal
status: implemented
---

# Задачи 22

Порядок существенен: задачи 1–2 (red-фаза) до правок, задача 5 (пропуск в гейте) до задачи 6
(архивация спеки 10), задача 4 (правка мета-теста 013) до задачи 7 (удаление workflow),
задача 8 (удаление тестов) до задачи 9 (пересборка baseline).

- [x] 1. Написать мета-тесты `packages/sdd-kit/tests/22-gatekeeper-removal/gatekeeper-removal.spec.ts` с объявлением `// spec: 22-gatekeeper-removal` и AC-метками в названиях тестов (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8). Красная фаза.
- [x] 2. Написать мета-тест пропуска AC↔тест на временном фикстур-каталоге: спека со статусом `approved` или `review` без упоминания AC даёт ошибку, спеки со статусами `draft` и `archived` — нет (AC-9).
- [x] 3. Удалить катало `packages/sdd-kit/gatekeeper/` и `.github/workflows/gatekeeper.yml`, а также `packages/sdd-kit/src/verify-with-cloudflare.mjs` (AC-1, AC-2, AC-5).
- [x] 4. Переписать `packages/sdd-kit/tests/13-continuous-verification-cloudflare/continuous-verification-cloudflare.spec.ts` так, чтобы AC-1 проверял запуск `npm run verify` в `.github/workflows/ci.yml`, а не в `cloudflare-pages.yml`. Число тестов не уменьшать (AC-4).
- [x] 5. Добавить в `packages/sdd-kit/src/sdd-gate.mjs` пропуск `checkAcTestLinks` для спек со статусами `draft` и `archived`; статус читать из `spec.md` через `STATUS_PATTERN` из `spec-parse.mjs` (AC-9).
- [x] 6. Перевести `specs/10-gatekeeping-automation/spec.md` в `status: archived` и добавить абзац «Судьба AC»: AC-1, AC-2, AC-3 замещены `spec:check` и `sdd:gate`, AC-4, AC-5 сняты решением спеки 22. Тексты AC не менять (AC-8).
- [x] 7. Удалить `.github/workflows/cloudflare-pages.yml` и добавить в `.github/workflows/ci.yml` шаг `npm run verify` в job `quality` после `npm run test:sdd` (AC-3, AC-4).
- [x] 8. Удалить каталог `packages/sdd-kit/tests/10-gatekeeping-automation/` (2 файла, 11 тестов) вместе с удалёнными скриптами (AC-7).
- [x] 9. Пересобрать `packages/sdd-kit/test-count-baseline.json` командой `npm run test:count` и убедиться, что повторный запуск не меняет файл (скрипта `test:count:check` в `package.json` нет) (AC-7).
- [x] 10. Перегенерировать `specs/README.md` (`npm run specs:index`) и `reports/traceability.md` (`npm run traceability`) после изменения статуса спеки 10 (AC-8).
- [x] 11. Прогнать `npm run verify`, `npm run test:sdd`, `npm run format:check`; убедиться, что мета-тесты 002, 007, 012, 013, 019, 020, 021 зелёные и число их тестов не уменьшилось (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9).
