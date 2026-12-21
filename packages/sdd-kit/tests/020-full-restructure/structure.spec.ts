// spec: 020-full-restructure
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
  workspaces?: string[];
  scripts: Record<string, string>;
};

describe('020 — Два контура и spec-kit структура репозитория', () => {
  it('AC-1: apps/web и packages/sdd-kit — workspace-пакеты с package.json', () => {
    expect(existsSync(resolve(ROOT, 'apps/web/package.json'))).toBe(true);
    expect(existsSync(resolve(ROOT, 'packages/sdd-kit/package.json'))).toBe(true);
    expect(pkg.workspaces).toEqual(['apps/web', 'packages/sdd-kit']);
  });

  it('AC-2: мета-тесты лежат в packages/sdd-kit/tests и запускаются отдельно', () => {
    expect(
      existsSync(resolve(ROOT, 'packages/sdd-kit/tests/020-full-restructure/structure.spec.ts')),
    ).toBe(true);
    expect(pkg.scripts['test:sdd']).toContain('packages/sdd-kit/vitest.config.ts');
    expect(pkg.scripts['test']).toBe('ng test');
  });

  it('AC-3: шаблоны spec-kit вне specs/, обязательные и опциональные артефакты', () => {
    for (const file of ['spec.md', 'plan.md', 'tasks.md']) {
      expect(existsSync(resolve(ROOT, 'packages/sdd-kit/templates/spec', file))).toBe(true);
    }
    expect(existsSync(resolve(ROOT, 'specs/000-template'))).toBe(false);
    const spec = resolve(ROOT, 'specs/020-full-restructure');
    for (const file of ['research.md', 'data-model.md', 'quickstart.md', 'contracts/README.md']) {
      expect(existsSync(resolve(spec, file))).toBe(true);
    }
  });

  it('AC-4: генераторы индекса спек и матрицы трассируемости', () => {
    expect(pkg.scripts['specs:index']).toContain('generate-index.mjs');
    expect(pkg.scripts['traceability']).toContain('traceability.mjs');
    expect(existsSync(resolve(ROOT, 'packages/sdd-kit/src/generate-index.mjs'))).toBe(true);
    expect(existsSync(resolve(ROOT, 'packages/sdd-kit/src/traceability.mjs'))).toBe(true);
    expect(existsSync(resolve(ROOT, 'specs/README.md'))).toBe(true);
    expect(existsSync(resolve(ROOT, 'reports/traceability.md'))).toBe(true);
  });

  it('AC-5: ADR фиксирует решение, последствия и откат', () => {
    const adr = readFileSync(resolve(ROOT, 'docs/adr/0001-two-contours-spec-kit.md'), 'utf8');
    expect(adr).toContain('## Контекст');
    expect(adr).toContain('## Решение');
    expect(adr).toContain('## Последствия');
    expect(adr).toContain('## Откат');
  });

  it('AC-6: слои app/entities/features/shared и границы импортов в ESLint', () => {
    for (const dir of ['entities', 'features', 'shared']) {
      expect(existsSync(resolve(ROOT, 'apps/web/src/app', dir))).toBe(true);
    }
    expect(existsSync(resolve(ROOT, 'apps/web/src/app/app.ts'))).toBe(true);
    const eslint = readFileSync(resolve(ROOT, 'eslint.config.mjs'), 'utf8');
    expect(eslint).toContain('no-restricted-imports');
    expect(eslint).toContain('apps/web/src/app/entities/**/*.ts');
    expect(eslint).toContain('apps/web/src/app/features/**/*.ts');
    expect(eslint).toContain('apps/web/src/app/shared/**/*.ts');
  });

  it('AC-7: verify, гейты, права агентов и CI обновлены', () => {
    expect(pkg.scripts['verify']).toContain('npm run test:sdd');
    const gate = readFileSync(resolve(ROOT, 'packages/sdd-kit/src/sdd-gate.mjs'), 'utf8');
    expect(gate).toContain('packages/sdd-kit/**');
    const impl = readFileSync(resolve(ROOT, '.opencode/agents/sdd-impl.md'), 'utf8');
    expect(impl).toContain("resource: 'apps/web/**'");
    const ci = readFileSync(resolve(ROOT, '.github/workflows/ci.yml'), 'utf8');
    expect(ci).toContain('npm run test:sdd');
    expect(existsSync(resolve(ROOT, 'packages/sdd-kit/test-count-baseline.json'))).toBe(true);
  });
});
