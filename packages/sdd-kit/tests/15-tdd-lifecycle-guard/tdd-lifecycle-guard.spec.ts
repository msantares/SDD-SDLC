// spec: 15-tdd-lifecycle-guard
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const AGENTS_DIR = resolve(process.cwd(), '.opencode', 'agents');

function readAgent(name: string): string {
  return readFileSync(resolve(AGENTS_DIR, `${name}.md`), 'utf8');
}

function frontmatter(name: string): string {
  return /^---\r?\n([\s\S]*?)\r?\n---/.exec(readAgent(name))?.[1] ?? '';
}

describe('TDD Lifecycle Guard (AC-1..AC-5)', () => {
  it('AC-1: sdd-test writes red tests before implementation', () => {
    const agent = readAgent('sdd-test');

    expect(agent).toMatch(/Red-фаза|red-фаз/i);
    expect(agent).toMatch(/до.*реализаци/i);
    expect(agent).toMatch(/падает|красн/i);
    // Пустышки вида expect(true).toBe(false) запрещены AC-1.
    expect(agent).toMatch(/expect\(true\)\.toBe\(false\)/);
  });

  it('AC-2: sdd-impl cannot edit test files', () => {
    const rules = editRules('sdd-impl');
    const denied = rules.filter((rule) => rule.effect === 'deny').map((rule) => rule.resource);

    expect(denied).toContain('apps/web/src/**/*.spec.ts');
    expect(denied).toContain('apps/web/src/**/*.test.ts');
    expect(denied).toContain('packages/sdd-kit/tests/**/*.spec.ts');
    expect(denied).toContain('e2e/**');
  });

  it('AC-3: sdd-test cannot edit src/** outside test files', () => {
    const allow = editRules('sdd-test')
      .filter((rule) => rule.effect === 'allow')
      .map((rule) => rule.resource);

    // Разрешены только тестовые пути, `apps/web/src/**` целиком не разрешён.
    expect(allow).not.toContain('apps/web/src/**');
    expect([...allow].sort()).toEqual(
      [
        'e2e/**',
        'apps/web/src/**/*.spec.ts',
        'apps/web/src/**/*.test.ts',
        'packages/sdd-kit/tests/**/*.spec.ts',
      ].sort(),
    );
  });

  it('AC-4: sdd-impl waits for the red-phase confirmation', () => {
    const agent = readAgent('sdd-impl');
    // Правило вынесено в справочный модуль docs/rules/implementation.md (спека 27, AC-8).
    const implementation = readFileSync(
      resolve(process.cwd(), 'docs/rules/implementation.md'),
      'utf8',
    );

    expect(agent).toContain('docs/rules/implementation.md');
    expect(implementation).toMatch(/red-фаз/i);
  });

  it('AC-5: sdd-verify confirms the checks ran', () => {
    const agent = readAgent('sdd-verify');

    expect(agent).toMatch(/exit code 0|exit code/);
    expect(agent).toMatch(/не пиши «зелено»|не пиши "зелено"/i);
  });
});

function editRules(name: string): { resource: string; effect: string }[] {
  const rules: { resource: string; effect: string }[] = [];
  let action = '';
  let resource = '';
  for (const raw of frontmatter(name).split(/\r?\n/)) {
    const line = raw.trim();
    const actionMatch = /^-\s*action:\s*([a-z_]+)\s*$/.exec(line);
    if (actionMatch !== null) {
      action = actionMatch[1] ?? '';
      continue;
    }
    if (action !== 'edit') {
      continue;
    }
    const resourceMatch = /^resource:\s*(.+?)\s*$/.exec(line);
    if (resourceMatch !== null) {
      resource = resourceMatch[1]?.replace(/^['"]|['"]$/g, '') ?? '';
      continue;
    }
    const effectMatch = /^effect:\s*([a-z]+)\s*$/.exec(line);
    if (effectMatch !== null) {
      rules.push({ resource, effect: effectMatch[1] ?? '' });
      action = '';
    }
  }
  return rules;
}
