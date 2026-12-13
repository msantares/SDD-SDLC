// spec: 007
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { execPath } from 'node:process';

import { afterEach, describe, expect, it } from 'vitest';

const gatePath = resolve(process.cwd(), 'scripts', 'sdd-gate.mjs');
const countPath = resolve(process.cwd(), 'scripts', 'count-tests.mjs');
const strykerPath = resolve(process.cwd(), 'stryker.config.json');
const roots: string[] = [];

interface FixtureOptions {
  readonly acCount?: number;
  readonly testFile?: Readonly<Record<string, string>>;
  readonly baseline?: Readonly<Record<string, number>> | undefined;
}

function specFile(acCount: number): string {
  const criteria = Array.from(
    { length: acCount },
    (_, index) => `- **AC-${index + 1}.** Дано что-то, когда проверка, тогда результат.`,
  ).join('\n');
  return [
    '---',
    'id: 001',
    'status: approved',
    '---',
    '',
    '# Fixture',
    '',
    '## Критерии приёмки',
    '',
    criteria,
    '',
  ].join('\n');
}

function tasksFile(acCount: number): string {
  const tasks = Array.from(
    { length: acCount },
    (_, index) => `- [ ] ${index + 1}. Задача AC-${index + 1}`,
  ).join('\n');
  return ['---', 'id: 001', 'status: approved', '---', '', '# Задачи', '', tasks, ''].join('\n');
}

function createRoot(options: FixtureOptions = {}): string {
  const { acCount = 1, testFile = {}, baseline } = options;
  const root = mkdtempSync(join(tmpdir(), 'sdd-gate-007-'));
  roots.push(root);

  const specDir = join(root, 'specs', '001-fixture');
  mkdirSync(specDir, { recursive: true });
  writeFileSync(join(specDir, 'spec.md'), specFile(acCount));
  writeFileSync(join(specDir, 'tasks.md'), tasksFile(acCount));

  for (const [relative, content] of Object.entries(testFile)) {
    const file = join(root, relative);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }

  if (baseline !== undefined) {
    const scriptsDir = join(root, 'scripts');
    mkdirSync(scriptsDir, { recursive: true });
    writeFileSync(join(scriptsDir, 'test-count-baseline.json'), JSON.stringify(baseline));
  }

  return root;
}

function runGate(root: string): { status: number | null; stderr: string } {
  const result = spawnSync(execPath, [gatePath, '--root', root], { encoding: 'utf8' });
  return { status: result.status, stderr: String(result.stderr ?? '') };
}

function testFileContent(specs: readonly string[], acIds: readonly string[]): string {
  const declarations = specs.length > 0 ? `// spec: ${specs.join(', ')}\n` : '';
  const tests = acIds.map((id) => `it('${id}: поведение', () => {});`).join('\n');
  return [declarations, tests, ''].join('\n');
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('sdd-gate: AC ↔ test', () => {
  it('AC-1: fails when an AC of the spec is not mentioned by any test', () => {
    const root = createRoot({
      acCount: 2,
      testFile: { 'src/app/a.spec.ts': testFileContent(['001'], ['AC-1']) },
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('AC-2');
  });

  it('AC-1: passes when every AC of the spec is mentioned', () => {
    const root = createRoot({
      acCount: 2,
      testFile: { 'src/app/a.spec.ts': testFileContent(['001'], ['AC-1', 'AC-2']) },
    });

    expect(runGate(root).status).toBe(0);
  });

  it('AC-2: fails when a test file has AC labels but no spec declaration', () => {
    const root = createRoot({
      acCount: 1,
      testFile: { 'src/app/a.spec.ts': testFileContent([], ['AC-1']) },
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('src/app/a.spec.ts');
    expect(result.stderr).toContain('// spec: NNN');
  });

  it('AC-2: fails when the declaration points to a missing spec', () => {
    const root = createRoot({
      acCount: 1,
      testFile: { 'src/app/a.spec.ts': testFileContent(['009'], ['AC-1']) },
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('несуществующую спеку');
  });

  it('AC-3: fails when the AC label is absent from the declared spec', () => {
    const root = createRoot({
      acCount: 1,
      testFile: { 'src/app/a.spec.ts': testFileContent(['001'], ['AC-1', 'AC-7']) },
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('фантомная метка AC-7');
  });

  it('AC-4: fails when a test file declares two specs', () => {
    const root = createRoot({
      acCount: 1,
      testFile: { 'src/app/a.spec.ts': testFileContent(['001', '002'], ['AC-1']) },
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('допустима одна');
  });
});

describe('test count baseline script', () => {
  it('AC-8: rewrites the baseline from the actual test files', () => {
    const root = createRoot({
      acCount: 1,
      testFile: { 'src/app/a.spec.ts': testFileContent(['001'], ['AC-1']) },
    });

    const result = spawnSync(execPath, [countPath, '--root', root], { encoding: 'utf8' });
    expect(result.status).toBe(0);

    const baseline = JSON.parse(
      readFileSync(join(root, 'scripts', 'test-count-baseline.json'), 'utf8'),
    ) as Record<string, number>;
    expect(baseline['src/app/a.spec.ts']).toBe(1);
  });
});

describe('mutation testing', () => {
  it('AC-9: Stryker targets src/app/core and has a break threshold', () => {
    const config = JSON.parse(readFileSync(strykerPath, 'utf8')) as {
      testRunner?: string;
      mutate?: string[];
      thresholds?: { break?: number };
    };
    const scripts = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };

    expect(config.testRunner).toBe('vitest');
    expect(config.mutate?.some((glob) => glob.includes('src/app/core'))).toBe(true);
    expect(typeof config.thresholds?.break).toBe('number');
    expect(scripts.scripts?.['mutation']).toContain('stryker');
  });

  it('AC-10: ignores Stryker output directories', () => {
    const gitignore = readFileSync(resolve(process.cwd(), '.gitignore'), 'utf8');

    expect(gitignore).toContain('/stryker');
    expect(gitignore).toContain('/reports');
  });
});

describe('sdd-gate: test count baseline', () => {
  it('AC-5: fails when a file declares fewer tests than the baseline', () => {
    const root = createRoot({
      acCount: 1,
      testFile: { 'src/app/a.spec.ts': testFileContent(['001'], ['AC-1']) },
      baseline: { 'src/app/a.spec.ts': 5 },
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('src/app/a.spec.ts');
    expect(result.stderr).toContain('в baseline 5');
  });

  it('AC-6: fails when a file listed in the baseline is deleted', () => {
    const root = createRoot({
      acCount: 1,
      testFile: { 'src/app/a.spec.ts': testFileContent(['001'], ['AC-1']) },
      baseline: { 'src/app/removed.spec.ts': 3 },
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('src/app/removed.spec.ts');
  });

  it('AC-7: skips the check when the baseline is absent', () => {
    const root = createRoot({
      acCount: 1,
      testFile: { 'src/app/a.spec.ts': testFileContent(['001'], ['AC-1']) },
    });

    expect(runGate(root).status).toBe(0);
  });
});
