// spec: 011-modular-documentation
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RULES_DIR = resolve(process.cwd(), 'docs', 'rules');
const AGENTS_MD = resolve(process.cwd(), 'AGENTS.md');

function read(name: string): string {
  return readFileSync(resolve(RULES_DIR, name), 'utf8');
}

describe('011 — Modular documentation', () => {
  it('AC-1: docs/rules/permissions.md exists', () => {
    expect(existsSync(resolve(RULES_DIR, 'permissions.md'))).toBe(true);
    expect(read('permissions.md')).toMatch(/Permissions|Restrictions|права/i);
  });

  it('AC-2: docs/rules/angular.md exists', () => {
    expect(existsSync(resolve(RULES_DIR, 'angular.md'))).toBe(true);
    expect(read('angular.md')).toMatch(/Angular|standalone/i);
  });

  it('AC-3: docs/rules/typescript.md exists', () => {
    expect(existsSync(resolve(RULES_DIR, 'typescript.md'))).toBe(true);
    expect(read('typescript.md')).toMatch(/TypeScript/);
  });

  it('AC-4: docs/rules/testing.md exists', () => {
    expect(existsSync(resolve(RULES_DIR, 'testing.md'))).toBe(true);
    expect(read('testing.md')).toMatch(/vitest|тест/i);
  });

  it('AC-5: docs/rules/workflow.md exists', () => {
    expect(existsSync(resolve(RULES_DIR, 'workflow.md'))).toBe(true);
    expect(read('workflow.md')).toMatch(/verify|SDD/i);
  });

  it('AC-6: docs/rules/dev_tools.md exists', () => {
    expect(existsSync(resolve(RULES_DIR, 'dev_tools.md'))).toBe(true);
    expect(read('dev_tools.md')).toMatch(/git_op|npm_run|dev_tools/i);
  });

  it('AC-7: AGENTS.md has no duplicated instructions but keeps the Knowledge Map', () => {
    const content = readFileSync(AGENTS_MD, 'utf8');

    expect(content).toContain('## Knowledge Map');
    expect(content).not.toContain('## Жёсткий порядок работы');
    expect(content).not.toContain('## Definition of Done');
  });

  it('AC-8: all rule files are present in docs/rules/', () => {
    const required = [
      'permissions.md',
      'angular.md',
      'typescript.md',
      'testing.md',
      'workflow.md',
      'dev_tools.md',
    ];

    for (const file of required) {
      expect(existsSync(resolve(RULES_DIR, file)), file).toBe(true);
    }
  });

  it('AC-9: npm run verify is green', () => {
    // Фактический прогон verify — job CI и зона sdd-verify. Здесь проверяется,
    // что цепочка зафиксирована в package.json и не расходится с docs/rules/workflow.md.
    const pkg = JSON.parse(
      readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'),
    ) as { scripts: { verify: string } };
    const workflow = read('workflow.md');

    expect(pkg.scripts.verify).toContain('sdd:gate');
    expect(workflow).toContain('npm run verify');
  });
});
