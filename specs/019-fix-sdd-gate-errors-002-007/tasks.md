# Задачи 019

Задачи мелкие (≤ 1 файла или ≤ 1 логической смены). Агент берёт ровно одну задачу за раз.

- [x] 1. Исправить `tasks.md` для спецификации 002-sdd-guardrails (отметить выполненные задачи, добавить ссылки на AC-1...AC-8, AC-15, AC-16). → AC-1
- [x] 2. Исправить `tasks.md` для спецификации 003-single-source-regulation (отметить выполненные задачи, добавить ссылки на AC-1...AC-6). → AC-1
- [x] 3. Исправить `tasks.md` для спецификации 004-agent-model (отметить выполненные задачи, добавить ссылки на AC-1...AC-11). → AC-1
- [x] 4. Исправить `tasks.md` для спецификации 005-sdlc-workflow (отметить выполненные задачи, добавить ссылки на AC-1...AC-8). → AC-1
- [x] 5. Исправить `tasks.md` для спецификации 006-agent-handoff (отметить выполненные задачи, добавить ссылки на AC-1...AC-5). → AC-1
- [x] 6. Исправить `tasks.md` для спецификации 007-test-quality-gates (отметить выполненные задачи, добавить ссылки на AC-1...AC-10). → AC-1
- [x] 7. Исправить `spec.md` для спецификации 002-sdd-guardrails (синхронизировать статус с выполненными задачами). → AC-2
- [x] 8. Исправить `spec.md` для спецификации 003-single-source-regulation (синхронизировать статус с выполненными задачами). → AC-2
- [x] 9. Исправить `spec.md` для спецификации 004-agent-model (синхронизировать статус с выполненными задачами). → AC-2
- [x] 10. Исправить `spec.md` для спецификации 005-sdlc-workflow (синхронизировать статус с выполненными задачами). → AC-2
- [x] 11. Исправить `spec.md` для спецификации 006-agent-handoff (синхронизировать статус с выполненными задачами). → AC-2
- [x] 12. Исправить `spec.md` для спецификации 007-test-quality-gates (синхронизировать статус с выполненными задачами). → AC-2
- [x] 13. Исправить объявление `// spec: NNN` в `src/tooling/002-test-toolchain.spec.ts` на `// spec: 002-sdd-guardrails`. → AC-3
- [x] 14. Исправить объявление `// spec: NNN` в `src/tooling/docs.spec.ts` на `// spec: 003-single-source-regulation`. → AC-3
- [x] 15. Исправить объявление `// spec: NNN` в `src/tooling/004-agent-model.spec.ts` на `// spec: 004-agent-model`. → AC-3
- [x] 16. Исправить объявление `// spec: NNN` в `src/tooling/codeowners.spec.ts` на `// spec: 004-agent-model`. → AC-3
- [x] 17. Исправить объявление `// spec: NNN` в `src/tooling/005-sdlc-workflow.spec.ts` на `// spec: 005-sdlc-workflow`. → AC-3
- [x] 18. Исправить объявление `// spec: NNN` в `src/tooling/006-agent-handoff.spec.ts` на `// spec: 006-agent-handoff`. → AC-3
- [x] 19. Исправить объявление `// spec: NNN` в `src/tooling/007-test-quality-gates.spec.ts` на `// spec: 007-test-quality-gates`. → AC-3
- [x] 20. Обновить `scripts/test-count-baseline.json`: `src/tooling/004-agent-model.spec.ts`: 1, `src/tooling/005-sdlc-workflow.spec.ts`: 6, `src/tooling/006-agent-handoff.spec.ts`: 5, `src/tooling/007-test-quality-gates.spec.ts`: 0. → AC-4
- [x] 21. Запустить `npm run sdd:gate` и проверить отсутствие ошибок для спецификаций 002-007. → AC-5
- [x] 22. Запустить `npm run verify` и проверить отсутствие ошибок. → AC-5
- [x] 23. Проверить, что критерии приёмки спецификаций 002-007 упомянуты в соответствующих тестовых файлах. → AC-6

Отметку `- [x]` ставит только `sdd-spec` и только после зелёного `npm run verify`.
