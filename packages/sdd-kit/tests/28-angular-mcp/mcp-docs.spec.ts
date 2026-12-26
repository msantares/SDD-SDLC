// spec: 28-angular-mcp
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

function read(relPath: string): string {
  return readFileSync(resolve(REPO_ROOT, relPath), 'utf8');
}

function instructionFiles(): string[] {
  const agents = readdirSync(resolve(REPO_ROOT, '.opencode', 'agents'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => `.opencode/agents/${name}`);
  const rules = readdirSync(resolve(REPO_ROOT, 'docs', 'rules'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => `docs/rules/${name}`);
  return ['AGENTS.md', '.opencode/skills/sdd/SKILL.md', ...agents, ...rules];
}

describe('AC-3: правила angular_* описаны в docs/rules/permissions.md', () => {
  it('AC-3: permissions.md содержит раздел про angular_*', () => {
    const text = read('docs/rules/permissions.md');

    expect(text).toContain('angular_*');
    expect(text).toContain('angular_search_documentation');
    expect(text).toContain('angular_get_best_practices');
    expect(text).toContain('angular_list_projects');
  });

  it('AC-3: frontmatter агентов не содержит allow на angular_*', () => {
    const agents = readdirSync(resolve(REPO_ROOT, '.opencode', 'agents')).filter((name) =>
      name.endsWith('.md'),
    );

    for (const name of agents) {
      const text = read(`.opencode/agents/${name}`);
      expect(text, `${name}: есть angular_*`).not.toMatch(/action:\s*angular_/);
    }
  });
});

describe('AC-4: docs/rules/mcp.md и бюджет инструкций', () => {
  it('AC-4: docs/rules/mcp.md существует и описывает подключение OpenCode', () => {
    const path = resolve(REPO_ROOT, 'docs', 'rules', 'mcp.md');

    expect(existsSync(path), 'нет файла docs/rules/mcp.md').toBe(true);
    const text = read('docs/rules/mcp.md');
    expect(text).toContain('opencode.jsonc');
    expect(text).toContain('--read-only');
    expect(text).toContain('angular_search_documentation');
    expect(text).toContain('angular_get_best_practices');
    expect(text).toContain('angular_list_projects');
  });

  it('AC-4: prompt-budget.spec.ts покрывает 18 файлов и порог не ниже фактического объёма', () => {
    const budget = read(
      'packages/sdd-kit/tests/25-agent-prompt-single-source/prompt-budget.spec.ts',
    );

    expect(budget).toContain('toBe(18)');
    const threshold = Number(/INSTRUCTION_BUDGET\s*=\s*(\d+)/.exec(budget)?.[1]);
    expect(Number.isFinite(threshold)).toBe(true);

    const actual = instructionFiles().reduce((sum, file) => sum + read(file).length, 0);
    expect(actual, `объём инструкций ${actual} > порога ${threshold}`).toBeLessThanOrEqual(
      threshold,
    );
  });
});
