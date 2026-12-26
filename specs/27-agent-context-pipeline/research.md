# Research 27 — варианты решения и внешние источники

## Рассматриваемые варианты

### Вариант A. Шаблон промпта как инструкция в промпте оркестратора (отвергнут)

Уже реализован в текущем виде: «Структура промпта (Обязательные блоки)»
(`.opencode/agents/sdd-orchestrator.md:100-106`). Модель сама решает, какие блоки включить,
и сама копирует AC. Отказ от доработки в пользу B/C, потому что вариативность остаётся:
забытый блок «Вне области» или усечённый AC всплывают только на ревью.

### Вариант B. Отдельная роль «сборщик контекста» (отвергнут)

Агент, которого оркестратор запускает перед каждым субагентом. Три причины отказа:

1. Сбор контекста здесь на 80% детерминирован (frontmatter, AC, «Вне области», пути, статус) —
   это работа скрипта, а не модели. Вариант C покрывает те же нужды без вызова LLM.
2. Контекст уже фрагментирован на шесть агентов с чистыми окнами. Седьмой, пересказывающий
   контекст оркестратора, добавляет слой искажения и ещё один вызов на каждый шаг
   (13 шагов алгоритма — 13 дополнительных запусков).
3. Роль конфликтует с действующим правилом «не вставляй содержимое файлов»
   (`sdd-orchestrator.md:90`): сборщик по определению должен вставить содержимое, иначе он
   не сборщик.

Единственная оправданная LLM-задача в этой области — exploration-поиск затрагиваемых файлов
по описанию задачи. Она вынесена в «Вне области» спеки: возвращать должен только список
путей, а не текст, и запускать — только когда пути неизвестны.

### Вариант C. Детерминированный генератор брифа (принят, AC-1/AC-2)

`task-brief.mjs` собирает бриф из данных спеки. Оркестратор передаёт субагенту путь.
Плюсы: одинаковый набор блоков всегда, AC копируются дословно, токены не тратятся на пересказ,
бриф проверяется мета-тестом. Минус: новый модуль и инструмент плагина.

### Вариант D. Внешнее состояние конвейера (принят, AC-4)

`reports/pipeline/<spec>-task-<N>.json` с шагом и числом кругов. Лечит причину «ЖЕЛЕЗНЫХ
ПРАВИЛ ХОДА» и «ЗАПРЕТА ДУБЛЕЙ»: после `/compact` оркестратор читает файл, а не восстанавливает
шаг по пересказу. Состояние — рабочий артефакт, не доказательство качества, поэтому в гейт
`sdd:gate` не входит и в git не попадает (`/reports/*` в `.gitignore`).

### Вариант E. Машинная схема отчёта для всех субагентов (принят, AC-3)

Расширение существующего приёма: у `sdd-review` уже есть токен-вердикт
(`sdd-review.md:66-71`), у red-фазы — JSON (`sdd-test.md:95-112`). Схема закрывает разрыв
для `sdd-impl`, `sdd-test`, `sdd-verify`.

### Вариант F. Метрики прогонов и дашборд (отложен)

`README.md:132-136` требует считать lead time и итерации доработки, но в `reports/` нет
артефактов прогонов — решения об агентах принимаются по ощущениям. Форму метрики нельзя
вывести без данных, поэтому вариант вынесен в «Вне области»: накапливать историю начинают
бриф и состояние из C/D, отдельная спека — позже.

### Вариант G. Лимит кругов исправлений в состоянии, а не в памяти (принят, AC-6)

Правило «не больше двух кругов» (`sdd-orchestrator.md:157`, дубль в `SKILL.md:56`) не имеет
счётчика: после `/compact` оркестратор не отличает первый круг от третьего. Решение — хранить
`attempts` в `reports/pipeline/<spec>-task-<N>.json` и отказывать в `validateState` при
`attempts >= MAX_ATTEMPTS`. Обоснование из источников: контекст — исчерпаемый ресурс, а
состояние цикла — то, что должно пережить сжатие; наблюдение о 40-часовом цикле без условий
остановки (Habr, Atreides07) показывает цену отсутствия счётчика.

### Вариант H. Снятие противоречия «копируй AC» vs «не вставляй содержимое файлов» (принят, AC-7)

`sdd-orchestrator.md:90` запрещает вставлять содержимое файлов, `:104` требует копировать
пункты AC. Разрешение: копирование делает `task-brief` (AC-1), блок «Критерии приемки (AC)»
из протокола удаляется. Обоснование: промпт должен быть «на правильной высоте» — модель не
должна заниматься детерминированной работой (Anthropic, context engineering; OpenAI,
harness engineering: «give Codex a map, not a 1,000-page instruction manual»).

### Вариант I. Дробление промптов по Knowledge Map (принят, AC-8)

Промпты `sdd-orchestrator.md` (14111 символов) и `sdd-impl.md` (8565) содержат справочные
разделы, не относящиеся к роли агента. Knowledge Map (`AGENTS.md:49-61`) заявляет модульность,
но справочные блоки в неё не вынесены. Решение: вынести протокол делегирования, фоновых
субагентов, последовательность вызовов и формат отчёта в `docs/rules/delegation.md`, правила
реализации и проверки по ходу — в `docs/rules/implementation.md`; в промпте остаётся ядро и
локальная карта модулей.

Метрика — **стартовый контекст агента** (промпт + `AGENTS.md` + обязательные модули), а не
суммарный бюджет 56719: перенос текста из промпта в модуль сумму не уменьшает, а стартовый
контекст уменьшает. Обоснование из источников: OpenAI, harness engineering — «give Codex a
map, not a 1,000-page instruction manual», `AGENTS.md` как оглавление, progressive disclosure;
Anthropic, context engineering — just-in-time retrieval через лёгкие идентификаторы (пути)
вместо предзагрузки.

Ограничение, зафиксированное в «Открытых вопросах»: гарантия чтения справочного модуля
промптом не даётся — это недетерминированный слой. Поэтому ядро (роль, права, маршрут,
инварианты, алгоритм) остаётся в промпте, а в модуль уходят только разделы, нужные не на
каждом шаге.

## Внешние источники

Прочитаны целиком:

- **Anthropic, «Effective context engineering for AI agents»** —
  <https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents>.
  Опоры для спеки: контекст — исчерпаемый ресурс с убывающей отдачей («context rot»,
  attention budget); системный промпт должен быть «на правильной высоте» — не хардкодить
  хрупкую логику и не быть размытым; **just-in-time retrieval через лёгкие идентификаторы
  (пути) вместо предзагрузки** — обоснование варианта C и действующего правила `:90`;
  **structured note-taking / memory вне контекста** — обоснование варианта D;
  **субагенты** дают изоляцию объёма и возвращают сжатую выжимку 1-2K токенов — обоснование
  варианта E.
- **Anthropic, «Building effective agents»** — <https://www.anthropic.com/engineering/building-effective-agents>.
  Workflow vs agents; пять паттернов (prompt chaining, routing, parallelization,
  orchestrator-workers, evaluator-optimizer); три принципа — простота, прозрачность, ACI.
  Опоры для AC-6: evaluator-optimizer как цикл, которому нужен предел итераций.
- **Anthropic, «How we built our multi-agent research system»** —
  <https://www.anthropic.com/engineering/multi-agent-research-system>.
  8 принципов промптинга; делегирование с objective, output format, guidance по инструментам
  и границами задачи; масштабирование усилий по сложности; end-state evaluation; «subagent
  output to a filesystem to minimize the game of telephone».
- **Anthropic, «Writing tools for AI agents»** —
  <https://www.anthropic.com/engineering/writing-tools-for-agents>. Namespacing, high-signal
  outputs, `response_format` enum, helpful errors — обоснование формы инструмента `task_brief`.
- **Anthropic, «Claude Code best practices»** —
  <https://www.anthropic.com/engineering/claude-code-best-practices>. Таблица
  «deterministic vs non-deterministic instructions»: промпт — модель решает, hooks/deny
  rules — харнес применяет всегда. **«Убрать IMPORTANT/ALL CAPS»**: усиление эмфазы не
  повышает надёжность; правило без исключений должно стать механизмом. Обоснование AC-6
  (счётчик в коде) и решения не переписывать «ЖЕЛЕЗНОЕ ПРАВИЛО ХОДА» в этой спеке.
- **Google for Developers, «Architecting efficient context-aware multi-agent framework for
  production»** — tiered context (working context / session / memory / artifacts), compiled
  view, scoped handoffs, narrative casting.
- **LangChain, «Context Engineering for agents»** —
  <https://www.langchain.com/blog/context-engineering-for-agents>. Рамка write / select /
  compress / isolate; 4 режима отказа — Context Poisoning, Context Distraction, Context
  Confusion, Context Clash.
- **GitHub spec-kit, `spec-driven.md`** — <https://github.com/github/spec-kit/blob/main/spec-driven.md>.
  Template-Driven Quality (7 приёмов), маркеры `[NEEDS CLARIFICATION]`, конституция из 9
  статей, включая Test-First Imperative.
- **OpenAI, «Harness engineering»** — <https://openai.com/index/harness-engineering/>.
  «Give Codex a map, not a 1,000-page instruction manual»; `AGENTS.md` как оглавление, `docs/`
  как system of record; progressive disclosure; инварианты через линтеры и структурные тесты;
  agent-to-agent review; «enforcing invariants, not micromanaging implementations».
- **Cognition/Devin — разбор беседы с Walden Yan (пересказ, не первоисточник)** —
  <https://jxnl.co/writing/2025/09/11/why-cognition-does-not-use-multi-agent-systems/>.
  Telephone game при передаче контекста; параллельные субагенты принимают несогласованные
  неявные решения; планирование как форма контекст-менеджмента.
- **Habr (Cloud.ru), «Границы применимости ИИ-агентов в разработке»** —
  <https://habr.com/ru/companies/cloud_ru/articles/1114676/>. Критерии приёмки до генерации
  кода; эксперимент с 22 агентами, пропустившими ошибку из-за узкого контекста; кросс-агентское
  ревью в 12-15 раз дороже по токенам; «управляй источниками истины»; ограничение прав
  агента надёжнее просьбы в промпте.
- **Habr (Camunda), «Промпты — это рекомендации, а не правила»** —
  <https://habr.com/ru/articles/1036626/>. Инцидент PocketOS; три паттерна структурного
  контроля (убрать инструмент, шлюз согласования, таблица бизнес-правил); вопрос «есть ли у
  агента способ всё равно это сделать?».
- **Habr (Atreides07), «Как встроить AI-агентов в разработку»** —
  <https://habr.com/ru/articles/1102790/>. AI Harness; 40-часовой цикл без условий остановки;
  «повторение одной и той же ошибки без новых результатов должно приводить к разбору причины»;
  архитектурные ограничения через автоматические проверки.

Не прочитаны целиком (технически недоступно, выводы по ним не делались):

- **Cognition, «Don't Build Multi-Agents»** — <https://cognition.com/blog/dont-build-multi-agents>.
  Три попытки `fetch_url_content` завершились таймаутом; использован пересказ беседы выше.
- **OpenAI, «GPT-5 prompting guide»** —
  <https://github.com/openai/openai-cookbook/blob/main/examples/gpt-5/gpt-5_prompting_guide.ipynb>.
  Возвращает 404 на blob-ссылке и 403 на `cookbook.openai.com`.
- **Anthropic, «Prompt engineering» docs** — <https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview>.
  Региональная блокировка («Claude is only available in certain regions»).
- **OpenAI, «A practical guide to building agents»** —
  <https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf>.
  PDF пришёл бинарным потоком без текстового слоя.

Общий консенсус источников: не плодить агентов, а чинить контекст — внешний стейт,
детерминированные артефакты, пути вместо содержимого, минимум промпта на максимум кода;
негнущиеся правила — в код и права, а не в эмфазу промпта.
