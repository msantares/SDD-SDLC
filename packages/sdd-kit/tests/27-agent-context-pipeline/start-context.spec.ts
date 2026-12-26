// spec: 27-agent-context-pipeline
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO_ROOT = resolve(process.cwd());
const BACKTICK = String.fromCharCode(96);

/**
 * Порог стартового контекста агента (спека 27, AC-8): размер промпта +
 * `AGENTS.md` + обязательные модули из Knowledge Map. Справочные модули
 * (`docs/rules/delegation.md`, `docs/rules/implementation.md`,
 * `docs/rules/file-ops.md`) в стартовый контекст не входят.
 */
const START_CONTEXT_BUDGET: Record<string, number> = {
  'sdd-orchestrator': 17602,
  'sdd-spec': 11300,
  'sdd-impl': 15339,
  'sdd-test': 11050,
  'sdd-review': 7800,
  'sdd-verify': 11300,
};

/** Суммарный бюджет инструкций (спека 27, AC-5). */
const INSTRUCTION_BUDGET = 58854;

function read(relPath: string): string {
  return readFileSync(resolve(REPO_ROOT, relPath), 'utf8');
}

function exists(relPath: string): boolean {
  return existsSync(resolve(REPO_ROOT, relPath));
}

/** Строка Knowledge Map агента: `| ` + имя + ` |`-колонки. */
function knowledgeMapRow(agent: string): string[] {
  const line = read('AGENTS.md')
    .split(/\r?\n/)
    .find((candidate) => candidate.startsWith(`| ${BACKTICK}${agent}${BACKTICK}`));

  expect(line, `Knowledge Map: нет строки для ${agent}`).toBeDefined();
  return (line as string).split('|').map((column) => column.trim());
}

/** Обязательные модули агента — вторая колонка Knowledge Map. */
function mandatoryModules(agent: string): string[] {
  return (knowledgeMapRow(agent)[2] ?? '')
    .split(',')
    .map((cell) => cell.trim().replaceAll(BACKTICK, ''))
    .filter((name) => name.length > 0)
    .map((name) => `${name}.md`);
}

/** Справочные модули агента — третья колонка Knowledge Map. */
function referenceModules(agent: string): string[] {
  return (knowledgeMapRow(agent)[3] ?? '')
    .split(',')
    .map((cell) => cell.trim().replaceAll(BACKTICK, ''))
    .filter((name) => name.length > 0)
    .map((name) => `${name}.md`);
}

function startContextSize(agent: string): number {
  const modules = mandatoryModules(agent);
  let size = read(`.opencode/agents/${agent}.md`).length + read('AGENTS.md').length;
  for (const module of modules) {
    size += read(`docs/rules/${module}`).length;
  }
  return size;
}

function agentFiles(): string[] {
  return Object.keys(START_CONTEXT_BUDGET).map((agent) => `.opencode/agents/${agent}.md`);
}

function ruleFiles(): string[] {
  return readdirSync(resolve(REPO_ROOT, 'docs', 'rules'))
    .filter((name: string) => name.endsWith('.md'))
    .map((name: string) => `docs/rules/${name}`);
}

describe('AC-8: стартовый контекст агентов', () => {
  it('AC-8: стартовый контекст каждого агента не превышает порог', () => {
    for (const agent of Object.keys(START_CONTEXT_BUDGET)) {
      const size = startContextSize(agent);
      const budget = START_CONTEXT_BUDGET[agent];

      expect(size, `${agent}: стартовый контекст ${size} > порога ${budget}`).toBeLessThanOrEqual(
        budget,
      );
    }
  });

  it('AC-8: справочные модули делегирования и реализации существуют и заявлены в Knowledge Map', () => {
    expect(exists('docs/rules/delegation.md')).toBe(true);
    expect(exists('docs/rules/implementation.md')).toBe(true);
    expect(referenceModules('sdd-orchestrator')).toContain('delegation.md');
    expect(referenceModules('sdd-impl')).toContain('implementation.md');
  });

  it('AC-8: справочные разделы вынесены из промптов в модули', () => {
    const delegation = read('docs/rules/delegation.md');
    const implementation = read('docs/rules/implementation.md');
    const orchestrator = read('.opencode/agents/sdd-orchestrator.md');
    const impl = read('.opencode/agents/sdd-impl.md');

    expect(delegation).toContain('Протокол делегирования задач');
    expect(delegation).toContain('Фоновые субагенты');
    expect(delegation).toContain('Последовательность вызовов');
    expect(delegation).toContain('Формат отчёта');
    expect(implementation).toContain('Правила реализации');
    expect(implementation).toContain('Проверки по ходу');

    expect(orchestrator).toContain('docs/rules/delegation.md');
    expect(impl).toContain('docs/rules/implementation.md');
  });

  it('AC-7: строка «Копируй соответствующие пункты из спеки» отсутствует в промпте и модуле', () => {
    const orchestrator = read('.opencode/agents/sdd-orchestrator.md');
    const delegation = read('docs/rules/delegation.md');

    expect(orchestrator).not.toContain('Копируй соответствующие пункты из спеки');
    expect(delegation).not.toContain('Копируй соответствующие пункты из спеки');
  });
});

describe('AC-5: правила работы с файлами — один модуль', () => {
  it('AC-5: правила работы с файлами живут в docs/rules/file-ops.md, дублей в промптах нет', () => {
    expect(exists('docs/rules/file-ops.md')).toBe(true);
    const fileOps = read('docs/rules/file-ops.md');

    for (const fragment of [
      '## Удаление файлов',
      '## Запись файлов',
      '## Разграничение прав доступа',
    ]) {
      expect(fileOps, fragment).toContain(fragment);
    }

    for (const agent of ['sdd-impl', 'sdd-test']) {
      const prompt = read(`.opencode/agents/${agent}.md`);

      expect(prompt, agent).not.toContain('Запрещено редактирование файлов в директории');
      expect(prompt, agent).not.toContain('git rm -f');
      expect(prompt, agent).toContain('docs/rules/file-ops.md');
    }
  });

  it('AC-5: суммарный объём инструкций не превышает порог', () => {
    const files = ['AGENTS.md', '.opencode/skills/sdd/SKILL.md', ...agentFiles(), ...ruleFiles()];
    const total = files.reduce((sum, file) => sum + read(file).length, 0);

    expect(total, `объём инструкций ${total} > порога ${INSTRUCTION_BUDGET}`).toBeLessThanOrEqual(
      INSTRUCTION_BUDGET,
    );
  });
});
