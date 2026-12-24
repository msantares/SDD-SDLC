---
id: 23-spec-frontmatter-validation
---

# Задачи 23

Порядок существенен: задачи 1–2 (red-фаза) до правок, задачи 3–6 (починка спек и шаблонов)
до задачи 7 (ужесточение проверки), задача 7 до задачи 9 (шаг CI).

- [x] 1. Написать мета-тесты `packages/sdd-kit/tests/23-spec-frontmatter-validation/frontmatter.spec.ts` с объявлением `// spec: 23-spec-frontmatter-validation`: `parseFrontMatter` возвращает поля валидного frontmatter и `null` для файла без `---` в первой строке (AC-1), обязательные поля `id`, `title`, `status`, `owner`, `created` (AC-2), точное совпадение `id` с именем каталога в `spec.md`, `plan.md`, `tasks.md` (AC-3), номер в заголовке равен номеру каталога (AC-4). Красная фаза.
- [x] 2. Написать мета-тесты на отсутствие `status` в `plan.md` и `tasks.md` во всех спеках и в шаблонах (AC-5) и на корректность `specs/README.md` после перегенерации (AC-6). Красная фаза.
- [x] 3. Восстановить frontmatter и заголовки в `specs/11-modular-documentation/spec.md`, `specs/13-continuous-verification-cloudflare/spec.md`, `specs/14-signal-state-testing-guide/spec.md`, `specs/15-tdd-lifecycle-guard/spec.md`: первая строка `---`, поля по шаблону, заголовок `# <номер каталога> — …`; значения брать из фактического состояния спеки (AC-1, AC-2, AC-4, AC-6).
- [x] 4. Привести `id` в `tasks.md` к имени каталога в 11 спеках (`010`, `016`, `017`, `002`, `003`, `004`, `005`, `006`, `007`, `008`, `009`), привести `id` в `plan.md` с ведущими нулями и добавить `id` в 7 `plan.md` (`11`, `12`, `13`, `14`, `18`, `19`, `7-test-quality-gates`) (AC-3).
- [x] 5. Удалить поле `status` из `packages/sdd-kit/templates/spec/plan.md` и `.../tasks.md` и из всех существующих `plan.md`/`tasks.md` (AC-5).
- [x] 6. Перегенерировать `specs/README.md` (`npm run specs:index`) и `reports/traceability.md` (`npm run traceability`); убедиться, что статус `unknown` и пустые названия исчезли (AC-6).
- [x] 7. Реализовать `parseFrontMatter` в `packages/sdd-kit/src/spec-parse.mjs` и подключить её в `spec-check.mjs`: проверка первой строки `---`, обязательных полей, `id` против имени каталога, номера в заголовке; заменить `STATUS_PATTERN` на результат разбора (AC-1, AC-2, AC-3, AC-4).
- [x] 8. Усилить проверку `id` в `packages/sdd-kit/tests/16-normalize-spec-numbering/normalize-spec-numbering.spec.ts`: точное сравнение с именем каталога вместо `startsWith`. Число тестов не уменьшать (AC-3).
- [x] 9. Добавить в `.github/workflows/ci.yml` шаг проверки дрейфа: перегенерация `specs/README.md` и `reports/traceability.md`, сравнение с закоммиченными файлами, ненулевой код и вывод разницы при расхождении (AC-7).
- [x] 10. Прогнать `npm run verify`, `npm run test:sdd`, `npm run format:check`; убедиться, что `npm run spec:check` зелёный на исправленных спеках и красный на фикстуре без frontmatter (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8).
