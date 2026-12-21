---
id: 020-full-restructure
status: implemented
---

# Быстрая проверка 020

```bash
npm ci
npm run test:sdd        # мета-тесты тулинга
npm run test:ci         # unit-тесты приложения с покрытием
npm run spec:check      # структура спек
npm run sdd:gate        # состояние спек и связь AC ↔ тесты
npm run specs:index     # обновить specs/README.md
npm run traceability    # обновить reports/traceability.md
npm run verify          # полный локальный прогон
```

Ожидаемый результат: все команды завершаются с exit code 0, `specs/README.md` и
`reports/traceability.md` актуальны, `specs/000-template` отсутствует.
