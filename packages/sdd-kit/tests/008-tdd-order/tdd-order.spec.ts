// spec: 008-tdd-order
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SKILL_MD = resolve(process.cwd(), '.opencode', 'skills', 'sdd', 'SKILL.md');
const AGENTS_DIR = resolve(process.cwd(), '.opencode', 'agents');

function readAgent(name: string): string {
  return readFileSync(resolve(AGENTS_DIR, `${name}.md`), 'utf8');
}

/**
 * Раздел «Порядок конвейера» из SKILL.md: строки до следующего заголовка.
 * AC-1 и AC-2 читают именно его, а не весь файл.
 */
function pipelineSection(): string[] {
  const lines = readFileSync(SKILL_MD, 'utf8').split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === '## Порядок конвейера');
  if (start === -1) {
    throw new Error('в SKILL.md нет раздела "## Порядок конвейера"');
  }
  const body: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^#{1,6}\s/.test(lines[i])) {
      break;
    }
    body.push(lines[i]);
  }
  return body;
}

/** Значение поля `steps` из YAML-frontmatter агента. */
function stepsOf(name: string): number {
  const match = /^steps:\s*(\d+)\s*$/m.exec(readAgent(name));
  if (match === null) {
    throw new Error(`у ${name}.md нет поля steps`);
  }
  return Number(match[1]);
}

/** Правила `edit` из frontmatter агента: { resource, effect }. */
function editRules(name: string): { resource: string; effect: string }[] {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readAgent(name))?.[1] ?? '';
  const rules: { resource: string; effect: string }[] = [];
  let action = '';
  let resource = '';
  for (const raw of frontmatter.split(/\r?\n/)) {
    const line = raw.trim();
    const actionMatch = /^-\s*action:\s*([a-z_]+)\s*$/.exec(line);
    if (actionMatch !== null) {
      action = actionMatch[1];
      continue;
    }
    if (action !== 'edit') {
      continue;
    }
    const resourceMatch = /^resource:\s*(.+?)\s*$/.exec(line);
    if (resourceMatch !== null) {
      resource = resourceMatch[1].replace(/^['"]|['"]$/g, '');
      continue;
    }
    const effectMatch = /^effect:\s*([a-z]+)\s*$/.exec(line);
    if (effectMatch !== null) {
      rules.push({ resource, effect: effectMatch[1] });
      action = '';
    }
  }
  return rules;
}

describe('TDD order in pipeline (AC-1..AC-4)', () => {
  it('AC-1: sdd-test comes before sdd-impl in SKILL.md', () => {
    const body = pipelineSection();
    const testIdx = body.findIndex((line) => line.includes('`sdd-test`'));
    const implIdx = body.findIndex((line) => line.includes('`sdd-impl`'));

    expect(testIdx).toBeGreaterThanOrEqual(0);
    expect(implIdx).toBeGreaterThanOrEqual(0);
    expect(testIdx).toBeLessThan(implIdx);
  });

  it('AC-2: sdd-test step describes red-phase', () => {
    const body = pipelineSection();
    const step = body.find((line) => line.includes('`sdd-test`')) ?? '';

    expect(step).toMatch(/red-фаз/i);
    expect(step).toMatch(/падает|до реализации/);
  });

  it('AC-3: sdd-test and sdd-impl steps >= 40', () => {
    expect(stepsOf('sdd-test')).toBeGreaterThanOrEqual(40);
    expect(stepsOf('sdd-impl')).toBeGreaterThanOrEqual(40);
  });

  it('AC-4: sdd-test edit restricted to test files', () => {
    const rules = editRules('sdd-test');
    const allow = rules.filter((rule) => rule.effect === 'allow').map((rule) => rule.resource);
    const deny = rules.filter((rule) => rule.effect === 'deny').map((rule) => rule.resource);

    expect(deny).toContain('*');
    expect([...allow].sort()).toEqual(
      [
        'e2e/**',
        'apps/web/src/**/*.spec.ts',
        'apps/web/src/**/*.test.ts',
        'packages/sdd-kit/tests/**/*.spec.ts',
      ].sort(),
    );
  });
});
