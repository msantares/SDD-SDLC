# angular22-sdd-lab

Полигон для тренировки **Spec-Driven Development (SDD)** и **AI-SDLC** на Angular 22.

Здесь нет «просто приложения»: каждый кусок поведения появился из спецификации в `specs/`,
а CI проверяет не только код, но и то, что за кодом стоит спека.

- Angular **22.3**, TypeScript **6.0**, standalone, signals, zoneless
- Unit: **vitest** (`@angular/build:unit-test`) · E2E: **Playwright**
- Линтеры: **ESLint** (flat config) + **angular-eslint**, форматирование: **Prettier**
- CI/CD: **GitHub Actions** → **Cloudflare Pages**

## Быстрый старт

```bash
nvm use              # Node 26.15.0 (.nvmrc)
npm ci
npm run format       # один раз: привести все файлы к стилю Prettier и закоммитить
npm start            # http://localhost:4200
```

Полезные команды:

| Команда                           | Что делает                                         |
| --------------------------------- | -------------------------------------------------- |
| `npm run verify`                  | спеки + гейт + линт + unit + мета-тесты + build    |
| `npm run spec:check`              | валидация `specs/`                                 |
| `npm run sdd:gate`                | согласованность спек, задач, AC и тестов           |
| `npm test` / `npm run test:ci`    | unit-тесты приложения (watch / с покрытием)        |
| `npm run test:sdd`                | мета-тесты SDD-тулинга (`packages/sdd-kit/tests/`) |
| `npm run specs:index`             | генерация `specs/README.md`                        |
| `npm run traceability`            | генерация `reports/traceability.md`                |
| `npm run e2e`                     | Playwright, сам поднимает `ng serve`               |
| `npm run lint` / `npm run format` | ESLint / Prettier                                  |

## Структура

```
apps/web/               Angular-приложение
  src/app/
    app/                оболочка приложения (routes, config)
    entities/           доменные модели и состояние (signals)
    features/           фичи, грузятся лениво
    shared/             переиспользуемое без доменной логики
packages/sdd-kit/       SDD-тулинг
  src/                  валидаторы, гейты, генераторы индекса и трассируемости
  templates/spec/       шаблоны spec.md / plan.md / tasks.md (+ опциональные)
  tests/<spec-id>/      мета-тесты правил и артефактов
  gatekeeper/           bash-гейты для CI
specs/                  спецификации — источник истины
  README.md             генерируемый индекс спек
e2e/                    Playwright-сценарии по номерам спек
docs/rules/             правила репозитория
docs/adr/               архитектурные решения
reports/traceability.md генерируемая матрица AC ↔ тесты
.github/                workflows, шаблон PR, инструкции для Copilot
AGENTS.md               правила для AI-агентов и разработчиков
```

## SDD-процесс

```
идея → specs/NNN/spec.md → review → status: approved
     → plan.md → tasks.md → реализация по одной задаче
     → тесты под AC → PR со ссылкой на спеку → CI → деплой
```

1. **Спека.** Копируешь `packages/sdd-kit/templates/spec/` в `specs/NNN-имя/`. Заполняешь `Зачем`,
   критерии приёмки в формате Given/When/Then и обязательно `Вне области`.
2. **Статусы.** `draft` → `review` → `approved` → `implemented`. Код пишется только после
   `approved` (правило из `AGENTS.md`).
3. **План и задачи.** `plan.md` — решение и риски, `tasks.md` — мелкие чекбоксы, по одному
   за итерацию.
4. **PR.** В описании обязательна ссылка вида `specs/001-task-board` или `SPEC-001`.
5. **Валидация.** `packages/sdd-kit/src/spec-check.mjs` падает, если нет `spec.md`/`plan.md`/`tasks.md`,
   нет поля `status`, нет обязательных разделов или нет задач.

Проверка ссылки на спеку в PR по умолчанию выключена. Включается репозиторной переменной
**Settings → Secrets and variables → Actions → Variables → `REQUIRE_SPEC_LINK = true`**.

## CI/CD

Один workflow `.github/workflows/ci.yml`:

| Job       | Что делает                                           |
| --------- | ---------------------------------------------------- |
| `quality` | `spec:check`, ESLint, `test:sdd`, `prettier --check` |
| `unit`    | unit-тесты с покрытием, артефакт `coverage`          |
| `e2e`     | Chromium + Playwright, отчёт при падении             |
| `build`   | production-сборка, артефакт `dist`                   |
| `deploy`  | только `push` в `main`, только если всё выше зелёное |

### Настройка деплоя в Cloudflare Pages

1. Создай проект в Cloudflare Dashboard → **Workers & Pages → Pages** (репозиторий можно
   подключить Git-интеграцией, тогда preview-деплои на PR дадутся автоматически).
2. Возьми API-токен с правом **Cloudflare Pages — Edit** и ID аккаунта.
3. В GitHub добавь secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
   и variable `CF_PAGES_PROJECT` (имя проекта в Pages).
4. При пуше в `main` job `deploy` выполнит:

   ```bash
   npx wrangler pages deploy dist/angular22-sdd-lab/browser --project-name="$CF_PAGES_PROJECT" --branch=main
   ```

Ручной деплой локально: `npx wrangler pages deploy dist/angular22-sdd-lab/browser`.

> Публичный репозиторий на GitHub даёт безлимитные минуты Actions. В приватном лимит
> 2000 минут/месяка — если он кончается, отключай `e2e` на каждый push (`paths-ignore`)
> или переводи тяжёлые прогоны на расписание.

## AI-SDLC: как это тренировать

Проект покрывает весь жизненный цикл разработки, а не только написание кода:

| Этап SDLC          | Артефакт в репозитории                                 |
| ------------------ | ------------------------------------------------------ |
| Требования         | `specs/NNN/spec.md` — критерии приёмки, границы объёма |
| Проектирование     | `specs/NNN/plan.md` — решения, контракты, риски        |
| Планирование работ | `specs/NNN/tasks.md` — декомпозиция на шаги            |
| Реализация         | `apps/web/` — по одной задаче за итерацию              |
| Верификация        | vitest + Playwright + `npm run verify`                 |
| Релиз              | GitHub Actions → Cloudflare Pages                      |
| Сопровождение      | Dependabot, AI-ревью в PR, метрики ниже                |

1. Заводи спеку через агента (Koda / Claude Code / Copilot): «сгенерируй `spec.md` по шаблону
   для фичи X». Твоё узкое место — ревью спеки, а не набивание кода.
2. После `approved` отдай агенту **один** пункт из `tasks.md`. Требуй `npm run verify` до
   ответа «готово».
3. Правило и стиль живут в `AGENTS.md` (+ `.github/copilot-instructions.md` для Copilot) —
   это и есть «стайлгайд как база для агента».
4. Считай метрики и выноси их в README или отдельный дашборд:
   - доля коммитов/строк, сделанных агентом;
   - lead time `спека → approved` и `approved → merge`;
   - количество итераций доработки после AI-ревью;
   - доля PR, где человек правил код, а не спеку.
5. AI-ревью подключай как отдельный гейт: CodeRabbit (бесплатно для публичных репозиториев),
   Copilot code review, Gemini Code Assist.

## Что дальше

Хорошие следующие спеки: `002-persistence` (localStorage), `003-drag-and-drop`,
`004-filters`, `005-signal-forms` (валидация через `@angular/forms/signals`),
`006-screenshot-testing` (Playwright + Storybook).
