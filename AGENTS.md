# AGENTS.md

Инструкция для AI-агентов и новых разработчиков. Действует на весь репозиторий.
Если правило здесь противоречит твоему умолчанию — верно правило здесь.

## Что это за проект

Полигон для тренировки Spec-Driven Development (SDD) и AI-SDLC на **Angular 22**.
Главный артефакт — не код, а спецификация в `specs/`. Код — производная от спеки.

Регламент SDD-процесса — в [`.opencode/skills/sdd/SKILL.md`](.opencode/skills/sdd/SKILL.md):
общие правила остаются здесь, порядок процесса — в skill, текст не дублируется.
порядок SDD см. в `.opencode/skills/sdd/SKILL.md`

## Команды

````bash
npm ci            # установка зависимостей (в CI только так)
npm start         # dev-сервер на :4200
npm run build     # production-сборка в dist/angular22-sdd-lab
npm test          # unit-тесты (vitest, watch в интерактивной сессии)
npm run test:ci   # unit-тесты с покрытием, без watch
npm run lint      # eslint (ts + html)
npm run format    # prettier --write .
npm run sdd:gate  # проверка согласованности спеки и документации
npm run e2e       # end-to-end тесты (Playwright)
# см. все спецификации в `specs/` по формату `specs/NNN-${name}` или `SPEC-NNN`

## Цепочка verify

```npm run verify`` выполняется по формуле:

```bash
npm run spec:check && npm run sdd:gate && npm run lint && npm run test:ci && npm run build
````

В цепочку **не входят** `format:check` и `e2e`. Форматирование проверяется в отдельном процессе. E2E запускается в CI независимо от verify.

```

## Стек и версии

- Angular **22.3**, TypeScript **6.0**, zoneless (по умолчанию с v21), `OnPush` (по умолчанию с v22)
- Состояние — **signals**. `RxJS` — только там, где уже используется
- Тесты: unit — **vitest** через `@angular/build:unit-test`, e2e — **Playwright**
- Линтеры: **eslint** (flat config, `eslint.config.mjs`) + **angular-eslint**, форматирование — **prettier**
- Node: `^22.22.3 || ^24.15.0 || >=26.0.0` (см. `.nvmrc`)

## Правила Angular

Подробнее: [SKILL.md](.opencode/skills/sdd/SKILL.md).

- Только standalone-компоненты, без `NgModule`. `standalone: true` не указывать.
- `changeDetection` не указывать — `OnPush` и так дефолт.
- Не использовать `@HostBinding` / `@HostListener` — только объект `host` в декораторе.
- Селекторы: `app-` префикс, kebab-case для элементов, camelCase для атрибутов.
- Имена файлов: `task-board.ts` / `task-board.html` / `task-board.css`, класс `TaskBoard`.
- В `imports` компонента — только нужные импорты.
- Новые фичи кладём в `src/app/features/<имя>/`, переиспользуемое — в `src/app/core/`.
- Пути к шаблонам и стилям — относительные от файла компонента.

## Правила TypeScript

- `strict` включён целиком. `any` запрещён — используй `unknown` и type guard.
- Явные `type`-импорты: `import { type Task } from '…'`.
- Публичные API — с аннотациями возвращаемого типа.
- Иммутабельность по умолчанию: `readonly`, новые массивы через spread, `update()` вместо мутации.
- Не глуши ошибки (`@ts-ignore`, `as unknown as …`) без комментария с обоснованием.

## Правила шаблонов

- Только новый control flow: `@if` / `@for` / `@switch` / `@empty`. `*ngIf` и `*ngFor` запрещены.
- `ngClass` / `ngStyle` не использовать — только `class` / `style` / `[class.x]` / `[style.x]`.
- В шаблонах не вызывать мутации, только чтение состояния и события.
- Доступность обязательна: label у полей, `aria-label` у кнопок без текста, видимый фокус.

## Тесты

- Каждая задача, закрывающая критерий приёмки (AC), обязана иметь тест.
- Unit — на сервисы и логику, без DOM. E2E — на пользовательские сценарии из спеки.
- Имя теста — на английском и по поведению из AC: `it('ignores an empty title')` для AC-3.
- Не пиши тесты, которые проверяют приватные детали реализации.
- Скриншотные тесты не добавляй, пока их нет в спеке.

## Чего не делать

- Не добавлять UI-библиотеки, state-менеджеры и CSS-фреймворки без отдельной спеки.
- Не коммитить секреты, токены и `.env`.
- Не пушить в `main` напрямую — только через PR.
- Права агентов зафиксировано отдельно в новой спеке.
- Стоп-условия и эскалация — там, в SKILL.md.
```
