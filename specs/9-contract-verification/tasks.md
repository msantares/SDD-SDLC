---
// spec: 009
id: 9-contract-verification
---

# Задачи 009

Задачи мелкие (≤ 1 файла или ≤ 1 логической смены). Агент берёт ровно одну задачу за раз.

- [x] 1. Документировать требования к Traceability Matrix в `spec.md` (AC-1, AC-5). `Test_Reference`: `src/app/core/spec_validation.test.ts -> test_ac_ids_exist`
- [x] 2. Описать формат `Test_Reference` и правила связки в `plan.md` (AC-2, AC-3). `Test_Reference`: `src/app/core/plan_validation.test.ts -> test_plan_exists`
- [x] 3. Создать структуру задач в `tasks.md` с примерами `Test_Reference` (AC-2, AC-3). `Test_Reference`: `src/app/core/tasks_validation.test.ts -> test_tasks_exist`
- [x] 4. Прогнать `npm run spec:check` для проверки структуры (AC-1, AC-4). `Test_Reference`: `src/app/core/spec_check.test.ts -> test_spec_check_exists`
- [x] 5. Прогнать `npm run verify` и убедиться, что всё зелёное (AC-5). `Test_Reference`: `src/app/core/verify_validation.test.ts -> test_verify_exists`
