// spec: 23-spec-frontmatter-validation
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const SPECS_DIR = join(REPO_ROOT, 'specs');
const TEMPLATES_DIR = join(REPO_ROOT, 'packages', 'sdd-kit', 'templates', 'spec');
const CI_WORKFLOW = join(REPO_ROOT, '.github', 'workflows', 'ci.yml');

function specDirs(): string[] {
  return readdirSync(SPECS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function frontMatterBlock(text: string): string | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  return match === null ? null : match[1];
}

describe('023 — Отсутствие status в plan.md/tasks.md и контроль индекса', () => {
  it('AC-5: шаблоны plan.md и tasks.md не содержат поле status', () => {
    for (const name of ['plan.md', 'tasks.md']) {
      const text = readFileSync(join(TEMPLATES_DIR, name), 'utf8');
      const block = frontMatterBlock(text);

      expect(block, name).not.toBeNull();
      expect(block, name).not.toMatch(/^\s*status:/m);
    }
  });

  it('AC-5: ни один plan.md и tasks.md в specs/ не содержит поле status во frontmatter', () => {
    const offenders: string[] = [];

    for (const dir of specDirs()) {
      for (const name of ['plan.md', 'tasks.md']) {
        const path = join(SPECS_DIR, dir, name);
        if (!existsSync(path)) {
          continue;
        }
        const block = frontMatterBlock(readFileSync(path, 'utf8'));
        if (block !== null && /^\s*status:/m.test(block)) {
          offenders.push(`${dir}/${name}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('AC-6: спеки 11, 13, 14, 15 имеют frontmatter, номер в заголовке и реальные статусы в индексе', () => {
    const readme = readFileSync(join(SPECS_DIR, 'README.md'), 'utf8');
    const expected: [string, string, string][] = [
      [
        '11-modular-documentation',
        'implemented',
        'Refactoring Project Documentation to Modular Structure',
      ],
      [
        '13-continuous-verification-cloudflare',
        'implemented',
        'Continuous Verification with Cloudflare Pages',
      ],
      ['14-signal-state-testing-guide', 'implemented', 'Signal-based State Testing Guide'],
      ['15-tdd-lifecycle-guard', 'implemented', 'TDD Lifecycle Guard'],
    ];

    for (const [dir, status, title] of expected) {
      const spec = readFileSync(join(SPECS_DIR, dir, 'spec.md'), 'utf8');
      const number = dir.split('-')[0];

      expect(spec.startsWith('---\n'), dir).toBe(true);
      expect(spec, dir).toMatch(new RegExp(`^# ${number} — `, 'm'));
      expect(readme, dir).toContain(`| [${dir}](${dir}/spec.md) | ${status} | ${title} |`);
    }
    expect(readme).not.toContain('| unknown |');
  });

  it('AC-7: CI перегенерирует артефакты и падает при расхождении с закоммиченными файлами', () => {
    const ci = readFileSync(CI_WORKFLOW, 'utf8');

    expect(ci).toContain('npm run specs:index');
    expect(ci).toContain('npm run traceability');
    expect(ci).toMatch(/git diff[^\n]*--exit-code/);
    expect(ci).toContain('specs/README.md');
    expect(ci).toContain('reports/traceability.md');
  });
});
