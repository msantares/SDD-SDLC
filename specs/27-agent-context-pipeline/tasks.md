---
id: 27-agent-context-pipeline
---

# Задачи 27

Порядок существенен: задачи 1-4 — red-фаза мета-тестов до правок, задача 5 (вынос
`mentionedAcIds`) до задачи 6 (генератор брифа), задача 6 до задачи 7 (инструмент плагина),
задача 7 до задачи 8 (права оркестратора), задача 8 до задачи 21 (правка протокола
делегирования), задача 13 (перенос правил) до задачи 14 (ссылки в промптах), задача 18
(baseline) после всех правок тестовых файлов, задачи 20 и 22 (red-фаза AC-6/AC-7) до задач
21, 23 и 24, задача 26 (red-фаза AC-8) до задач 27-30, задача 29 (ссылки в промптах) до
задачи 30 (правка `prompt-budget.spec.ts`), задача 31 (baseline) после задач 26-30, задачи
33 и 35 и 37 (red-фаза AC-9/AC-10/AC-13) до задач 34, 36 и 38, задача 34 (схема отчёта) до
задачи 40 (поле `readModules` в промптах), задача 41 (baseline) после задач 33-40, задачи
25, 32 и 42 — прогоны проверок.

- [x] 1. Написать мета-тесты `packages/sdd-kit/tests/27-agent-context-pipeline/task-brief.spec.ts` с объявлением `// spec: 27-agent-context-pipeline`: `buildBrief` возвращает все шесть разделов, копирует «Вне области» дословно, фильтрует AC одиночные и диапазоном, при пустом `files` печатает «не заданы». Красная фаза. (AC-1)
- [x] 2. Написать мета-тест, что CLI `task-brief.mjs --spec <номер> --task <N>` создаёт `reports/briefs/<номер>-task-<N>.md` и печатает путь. Красная фаза. (AC-1)
- [x] 3. Написать мета-тесты `packages/sdd-kit/tests/27-agent-context-pipeline/agent-report.spec.ts`: валидный блок проходит `validateReport`, отсутствие блока даёт `parseReport === null`, невалидный `status`, пустой `files` и битый JSON дают ошибки. Красная фаза. (AC-3)
- [x] 4. Написать мета-тесты `packages/sdd-kit/tests/27-agent-context-pipeline/pipeline-state.spec.ts`: валидное состояние проходит `validateState`; невалидный `step`, отрицательный `attempts`, не-ISO `updatedAt` и отсутствие обязательного поля дают ошибки. Красная фаза. (AC-4)
- [x] 5. Вынести разбор AC из `collectMentionedIds` (`packages/sdd-kit/src/sdd-gate.mjs:88-105`) в функцию `mentionedAcIds(taskLine)` в `packages/sdd-kit/src/spec-parse.mjs`; `collectMentionedIds` вызывает её без изменения поведения. (AC-1)
- [x] 6. Создать `packages/sdd-kit/src/task-brief.mjs`: чистая `buildBrief({specId, specText, planText, tasksText, task, files})` и CLI `--spec/--task/--root/--files`, пишущий `reports/briefs/<номер>-имя-task-<N>.md`. (AC-1)
- [x] 7. Добавить в `.opencode/plugins/dev-tools.ts` инструмент `task_brief` по схеме `parse_log`: проверка `dev_tools` на строку `node packages/sdd-kit/src/task-brief.mjs …`, запуск без shell, возврат пути к брифу. (AC-2)
- [x] 8. В `.opencode/agents/sdd-orchestrator.md` добавить `dev_tools` allow на `node packages/sdd-kit/src/task-brief.mjs *` и `edit` allow на `reports/pipeline/**`; переписать «Передача задачи» (`:83-90`) на передачу пути к брифу вместо ручного сбора блоков. (AC-2, AC-4)
- [x] 9. Создать `packages/sdd-kit/src/agent-report.mjs`: `parseReport(text)` и `validateReport(data)` по схеме из `plan.md` («Данные и контракты»). (AC-3)
- [x] 10. В `.opencode/agents/sdd-impl.md` и `.opencode/agents/sdd-test.md` добавить требование завершать отчёт JSON-блоком по схеме `agent-report.mjs`. (AC-3)
- [x] 11. В `.opencode/agents/sdd-verify.md` добавить требование завершать отчёт JSON-блоком по схеме `agent-report.mjs`. (AC-3)
- [x] 12. Создать `packages/sdd-kit/src/pipeline-state.mjs`: `validateState(data)`, `readState`, `writeState` и CLI `validate <файл>`. (AC-4)
- [x] 13. Создать `docs/rules/file-ops.md`, перенеся без изменения смысла блоки «Удаление файлов» (`sdd-impl.md:138-166`), «Запись файлов» (`sdd-impl.md:173-178`) и «Разграничение прав доступа» (`sdd-test.md:127-130`). (AC-5)
- [x] 14. Заменить перенесённые блоки в `.opencode/agents/sdd-impl.md` и `.opencode/agents/sdd-test.md` ссылкой на `docs/rules/file-ops.md`; добавить модуль в Knowledge Map `AGENTS.md`. (AC-5)
- [x] 15. Синхронизировать `docs/rules/permissions.md` с frontmatter оркестратора: добавить `node packages/sdd-kit/src/task-brief.mjs *` и `reports/pipeline/**`; описать `task_brief` в `docs/rules/dev_tools.md`. (AC-2, AC-4)
- [x] 16. В `.opencode/agents/sdd-orchestrator.md` зафиксировать чтение `reports/pipeline/<номер>-task-<N>.json` при старте и запись шага после каждого `<background-result>`. (AC-4)
- [x] 17. Обновить `packages/sdd-kit/tests/25-agent-prompt-single-source/prompt-budget.spec.ts`: замер покрывает 15 файлов, порог не превышает 56719; число утверждений теста не уменьшать. (AC-5)
- [x] 18. Пересобрать `packages/sdd-kit/test-count-baseline.json` командой `npm run test:count`. (AC-1, AC-3, AC-4)
- [x] 19. Прогнать `npm run format`, затем `npm run verify`, `npm run test:sdd`, `npm run format:check`; убедиться, что мета-тесты 002, 003, 007, 012, 013, 016, 019, 020, 021, 025 зелёные и число их тестов не уменьшилось. (AC-1, AC-2, AC-3, AC-4, AC-5)
- [x] 20. Написать мета-тест в `packages/sdd-kit/tests/27-agent-context-pipeline/delegation.spec.ts`: `sdd-orchestrator.md` не содержит строки `Копируй соответствующие пункты из спеки` и содержит `reports/briefs/`; шаг 9 алгоритма упоминает `attempts`, формулировка `не больше двух кругов` отсутствует. Красная фаза до задач 21 и 25. (AC-6, AC-7)
- [x] 21. Удалить из `.opencode/agents/sdd-orchestrator.md` блок «Критерии приемки (AC)» (`:104`) и строку «Копируй соответствующие пункты из спеки», заменив их ссылкой на путь к брифу; не добавлять взамен нового текста. (AC-7)
- [x] 22. Расширить мета-тесты `pipeline-state.spec.ts`: `attempts === 3` даёт ошибку `превышен лимит кругов`, `attempts === 2` валиден, `MAX_ATTEMPTS` экспортирован из `pipeline-state.mjs`. Красная фаза до задачи 23. (AC-6)
- [x] 23. Реализовать в `packages/sdd-kit/src/pipeline-state.mjs` константу `MAX_ATTEMPTS = 3` и ошибку `превышен лимит кругов` при `attempts >= MAX_ATTEMPTS` в `validateState`. (AC-6)
- [x] 24. В `.opencode/agents/sdd-orchestrator.md` заменить шаг 9 алгоритма (`:157`) формулировку «Не больше двух кругов исправлений» на сверку `attempts` в `reports/pipeline/<номер>-task-<N>.json` с эскалацией при достижении `MAX_ATTEMPTS`; дубль правила в `.opencode/skills/sdd/SKILL.md:56` не трогать (вне области спеки). (AC-6)
- [x] 25. Прогнать `npm run verify` и `npm run test:sdd` после задач 20-24; убедиться, что `delegation.spec.ts` и `pipeline-state.spec.ts` зелёные и бюджет инструкций не превышен. (AC-5, AC-6, AC-7)
- [x] 26. Написать мета-тест `packages/sdd-kit/tests/27-agent-context-pipeline/start-context.spec.ts`: для каждого из шести агентов стартовый контекст (промпт + `AGENTS.md` + обязательные модули из Knowledge Map) не превышает порог; `docs/rules/delegation.md` и `docs/rules/implementation.md` существуют; строка `Копируй соответствующие пункты из спеки` отсутствует в промпте оркестратора и в `delegation.md`. Красная фаза до задач 27-30. (AC-7, AC-8)
- [x] 27. Создать `docs/rules/delegation.md`, перенеся из `sdd-orchestrator.md` блоки «Протокол делегирования задач» (`:92-114`, без строки `Копируй соответствующие пункты из спеки`), «Фоновые субагенты и `<background-result>`» (`:115-131`), «Последовательность вызовов» (`:163-170`), «Формат отчёта» (`:177-188`). (AC-8)
- [x] 28. Создать `docs/rules/implementation.md`, перенеся из `sdd-impl.md` блоки «Правила реализации» (`:121-137`) и «Проверки по ходу» (`:180-185`). (AC-8)
- [x] 29. Заменить перенесённые блоки в `.opencode/agents/sdd-orchestrator.md` и `.opencode/agents/sdd-impl.md` ссылкой на соответствующий модуль с условием чтения; добавить оба модуля в Knowledge Map `AGENTS.md` колонкой «Справочные». (AC-8)
- [x] 30. Обновить `packages/sdd-kit/tests/25-agent-prompt-single-source/prompt-budget.spec.ts`: замер покрывает 17 файлов; утверждения AC-1 про «Протокол делегирования задач», «Атомарность задачи», «Структура промпта», «Минимизация галлюцинаций», «Обработка ошибок» проверяются в `docs/rules/delegation.md`; число утверждений не уменьшать. (AC-5, AC-8)
- [x] 31. Пересобрать `packages/sdd-kit/test-count-baseline.json` командой `npm run test:count` после задач 26-30. (AC-7, AC-8)
- [x] 32. Прогнать `npm run format`, затем `npm run verify`, `npm run test:sdd`, `npm run format:check`; убедиться, что `start-context.spec.ts`, `delegation.spec.ts`, `pipeline-state.spec.ts` и мета-тесты 002, 003, 007, 011, 012, 013, 016, 019, 020, 021, 025 зелёные и число их тестов не уменьшилось. (AC-5, AC-6, AC-7, AC-8)
- [x] 33. Написать мета-тесты `packages/sdd-kit/tests/27-agent-context-pipeline/report-evidence.spec.ts`: `knownScripts(root)` возвращает имена скриптов `package.json`; `checks[].cmd` с префиксом `npm run ` сопоставляется со скриптом; неизвестная команда даёт ошибку; `exitCode !== 0` без `evidence` даёт ошибку; валидный отчёт с `evidence` проходит. Красная фаза до задачи 34. (AC-9)
- [x] 34. Расширить `packages/sdd-kit/src/agent-report.mjs`: экспорт `knownScripts(root)`, проверка `checks[].cmd` против скриптов `package.json`, обязательность `evidence` при ненулевом `exitCode`, поле `readModules` в схеме и его валидация по Knowledge Map. (AC-9, AC-11)
- [x] 35. Написать мета-тест `packages/sdd-kit/tests/27-agent-context-pipeline/rule-links.spec.ts`: гейт сообщает об ошибке для ссылки `docs/rules/<имя>.md` на отсутствующий файл (фикстура с битой ссылкой); валидные ссылки проходят; сообщение содержит путь файла и строку. Красная фаза до задачи 36. (AC-10)
- [x] 36. Реализовать в `packages/sdd-kit/src/sdd-gate.mjs` проверку ссылок `docs/rules/*.md` в теле промптов агентов: разбор backtick-токенов вида `docs/rules/`, разрешение пути относительно корня, ошибка при отсутствии файла. Проверка включается в `collectErrors`. (AC-10)
- [x] 37. Написать мета-тест `packages/sdd-kit/tests/27-agent-context-pipeline/semantic-duplicates.spec.ts`: фикстура с перефразированным дублем (два предложения с одинаковым набором значимых слов, разная пунктуация и порядок) даёт ошибку гейта; строки короче 40 символов и слова короче 6 символов игнорируются; валидные уникальные строки проходят. Красная фаза до задачи 38. (AC-13)
- [x] 38. Реализовать в `packages/sdd-kit/src/sdd-gate.mjs` функцию `checkSemanticDuplicates(root)`: нормализация строк (слова длины ≥ 6, без регистра, пунктуации и порядка), сравнение наборов токенов между промптами и `docs/rules/*.md`, ошибка при совпадении; интеграция в `collectErrors`. (AC-13)
- [x] 39. В `.opencode/skills/sdd/SKILL.md` добавить в раздел «Стоп-условия и эскалация» правило об эскалации после `MAX_ATTEMPTS` кругов исправлений без нового результата; в `.opencode/agents/sdd-orchestrator.md` заменить дубль формулировки ссылкой на раздел; проверить отсутствие дословного дубля строки ≥ 40 символов между файлами. (AC-12)
- [x] 40. В `.opencode/agents/sdd-impl.md`, `sdd-test.md`, `sdd-verify.md` добавить требование указывать в JSON-блоке отчёта поле `readModules` — список прочитанных модулей `docs/rules/`; в `docs/rules/delegation.md` описать поле. (AC-11)
- [x] 41. Пересобрать `packages/sdd-kit/test-count-baseline.json` командой `npm run test:count` после задач 33-40. (AC-9, AC-10, AC-11, AC-12, AC-13)
- [x] 42. Прогнать `npm run format`, затем `npm run verify`, `npm run test:sdd`, `npm run format:check`; убедиться, что `report-evidence.spec.ts`, `rule-links.spec.ts`, `semantic-duplicates.spec.ts` и мета-тесты 002, 003, 007, 011, 012, 013, 016, 019, 020, 021, 025 зелёные и число их тестов не уменьшилось. (AC-9, AC-10, AC-11, AC-12, AC-13)
