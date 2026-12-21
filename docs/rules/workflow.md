# Workflow Rules

## Регламент SDD-процесса

Регламент SDD-процесса — в [`.opencode/skills/sdd/SKILL.md`](.opencode/skills/sdd/SKILL.md):
общие правила остаются здесь, порядок процесса — в skill, текст не дублируется.
порядок SDD см. в `.opencode/skills/sdd/SKILL.md`

## Команды

- `npm ci` — установка зависимостей (в CI только так)
- `npm start` — dev-сервер на :4200
- `npm run build` — production-сборка в dist/angular22-sdd-lab
- `npm test` — unit-тесты (vitest, watch в интерактивной сессии)
- `npm run test:ci` — unit-тесты с покрытием, без watch
- `npm run lint` — eslint (ts + html)
- `npm run format` — prettier --write .
- `npm run sdd:gate` — проверка согласованности спеки и документации
- `npm run e2e` — end-to-end тесты (Playwright)

## Цепочка verify

Команда `npm run verify` выполняется по формуле:

```bash
npm run spec:check && npm run sdd:gate && npm run lint && npm run test:ci && npm run build
```

В цепочку **не входят** `format:check` и `e2e`. Форматирование проверяется в отдельном процессе. E2E запускается в CI независимо от verify.
