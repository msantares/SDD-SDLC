---
id: 10-gatekeeping-automation
---

# Задачи 010 — Gatekeeping Automation

Задачи мелкие (≤ 1 файла или ≤ 1 логической смены). Агент берёт ровно одну задачу за раз.

- [x] 1. Создать `scripts/gatekeeper/check-spec.sh` для проверки наличия `spec.md` и статуса `approved` (AC-1).
- [x] 2. Создать `scripts/gatekeeper/check-tasks.sh` для проверки закрытых задач и `Test_Reference` (AC-2).
- [x] 3. Создать `scripts/gatekeeper/check-verify.sh` для проверки успешного выполнения `npm run verify` (AC-3).
- [x] 4. Написать unit-тесты для всех скриптов проверки в `scripts/gatekeeper/tests/`. `Test_Reference`: `src/app/core/gatekeeper_scripts.test.ts` (AC-4)
- [x] 5. Создать `.github/workflows/gatekeeper.yml` для интеграции скриптов в CI (AC-5).
- [x] 6. Написать/обновить тесты под AC-1, AC-2, AC-3, AC-4, AC-5. `Test_Reference`: `src/app/core/gatekeeper_validation.test.ts` (AC-1, AC-2, AC-3, AC-4, AC-5)
- [x] 7. Прогнать `npm run verify` и убедиться, что всё зелёное (AC-3).
