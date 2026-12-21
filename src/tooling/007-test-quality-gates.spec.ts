// spec: 007-test-quality-gates
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { execPath } from 'node:process';

import { afterEach, describe, expect, it } from 'vitest';

const gatePath = resolve(process.cwd(), 'scripts', 'sdd-gate.mjs');
const root = process.cwd();

const roots: string[] = [];

function createRoot(files: Readonly<Record<string, string>>): string {
  const dir = mkdtempSync(join(tmpdir(), 'sdd-gate-'));
  roots.push(dir);
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = join(dir, relPath);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, content);
  }
  return dir;
}

interface GateResult {
  status: number | null;
  stderr: string;
}

function runGate(files: Record<string, string>): GateResult {
  const dir = createRoot(files);
  const result = spawnSync(execPath, [gatePath, '--root', dir], { encoding: 'utf8' });
  return { status: result.status, stderr: result.stderr ?? '' };
}

/**
 * Фикстура: спека с AC-1..AC-N и один тестовый файл.
 * `testAc` — какие AC упомянуты в названиях тестов.
 */
function specFixture(acCount: number, testAc: number[]): Record<string, string> {
  const acs = Array.from({ length: acCount }, (_, i) => `- **AC-${i + 1}.** Criterion ${i + 1}`).join('\n');
  const testTitles = testAc
    .map((n) => `  it('AC-${n}: works', () => {\n    expect(true).toBe(true);\n  });`)
    .join('\n');
  return {
    'specs/007-test-quality-gates/spec.md': `---\nid: 007\nstatus: draft\n---\n\n## Критерии приёмки\n\n${acs}\n`,
    'specs/007-test-quality-gates/tasks.md': `# Задачи\n\n${Array.from(
      { length: acCount },
      (_, i) => `- [ ] ${i + 1}. Задача (AC-${i + 1})`,
    ).join('\n')}\n`,
    'src/tooling/007-test-quality-gates.spec.ts': [
      '// spec: 007-test-quality-gates',
      "import { describe, it, expect } from 'vitest';",
      '',
      "describe('007', () => {",
      testTitles,
      '});',
      '',
    ].join('\n'),
  };
}

describe('007 — Зелёный verify и машинные гарантии качества тестов', () => {
  afterEach(() => {
    for (const dir of roots) {
      rmSync(dir, { recursive: true, force: true });
    }
    roots.length = 0;
  });

  it('AC-1: every AC of a spec must be mentioned in a test title', () => {
    const ok = runGate(specFixture(2, [1, 2]));
    expect(ok.status, ok.stderr).toBe(0);

    const missing = runGate(specFixture(2, [1]));
    expect(missing.status).not.toBe(0);
    expect(missing.stderr).toContain('AC-2 не упомянут ни в одном тесте');
  });

  it('AC-2: AC label without a spec declaration fails the gate', () => {
    const files = specFixture(1, [1]);
    delete files['src/tooling/007-test-quality-gates.spec.ts'];
    const result = runGate({
      ...files,
      'src/tooling/007-test-quality-gates.spec.ts': [
        "import { describe, it, expect } from 'vitest';",
        '',
        "describe('007', () => {",
        "  it('AC-1: works', () => {",
        '    expect(true).toBe(true);',
        '  });',
        '});',
        '',
      ].join('\n'),
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('есть AC-метки, но нет объявления');
  });

  it('AC-3: phantom AC label fails the gate', () => {
    const result = runGate(specFixture(2, [1, 3]));

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('фантомная метка AC-3');
  });

  it('AC-4: two spec declarations in one file fail the gate', () => {
    const files = specFixture(1, [1]);
    files['src/tooling/007-test-quality-gates.spec.ts'] = [
      '// spec: 007-test-quality-gates',
      '// spec: 002-sdd-guardrails',
      "import { describe, it, expect } from 'vitest';",
      '',
      "describe('007', () => {",
      "  it('AC-1: works', () => {",
        '    expect(true).toBe(true);',
      '  });',
      '});',
      '',
    ].join('\n');
    const result = runGate(files);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('файл объявляет 2 спеки');
  });

  it('AC-5: baseline lower than actual test count is allowed, higher fails', () => {
    const files = specFixture(1, [1]);
    files['scripts/test-count-baseline.json'] = JSON.stringify(
      { 'src/tooling/007-test-quality-gates.spec.ts': 99 },
      null,
      2,
    );
    const result = runGate(files);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('в baseline 99');
  });

  it('AC-6: file deleted but present in baseline fails the gate', () => {
    const files = specFixture(1, [1]);
    delete files['src/tooling/007-test-quality-gates.spec.ts'];
    files['scripts/test-count-baseline.json'] = JSON.stringify(
      { 'src/tooling/007-test-quality-gates.spec.ts': 1 },
      null,
      2,
    );
    const result = runGate(files);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('удалён, но есть в baseline');
  });

  it('AC-7: gate skips baseline check when baseline file is absent', () => {
    const result = runGate(specFixture(1, [1]));

    expect(result.status, result.stderr).toBe(0);
  });

  it('AC-8: npm run test:count rewrites baseline', () => {
    const dir = createRoot({
      'src/app/app.spec.ts': [
        "import { describe, it, expect } from 'vitest';",
        '',
        "describe('Test', () => {",
        "  it('should work', () => {",
        '    expect(true).toBe(true);',
        '  });',
        '});',
        '',
      ].join('\n'),
    });
    // npm — .cmd на Windows, без shell spawn его не находит.
    const result = spawnSync('npm', ['run', 'test:count', '--', '--root', dir], {
      shell: true,
      encoding: 'utf8',
    });
    expect(result.status, result.stderr).toBe(0);

    const baselinePath = join(dir, 'scripts', 'test-count-baseline.json');
    expect(existsSync(baselinePath)).toBe(true);
    const baseline = JSON.parse(readFileSync(baselinePath, 'utf8')) as Record<string, number>;
    expect(baseline['src/app/app.spec.ts']).toBe(1);
  });

  it('AC-9: mutation config and threshold are pinned in the repository', () => {
    // Фактический прогон Stryker занимает >40 с и зависит от окружения, поэтому
    // в unit-набор не входит: здесь проверяется зафиксированная конфигурация
    // (target `src/app/core/**` и порог break). Прогон мутаций — job CI.
    const configPath = resolve(root, 'stryker.config.json');
    expect(existsSync(configPath)).toBe(true);
    const config = JSON.parse(readFileSync(configPath, 'utf8')) as {
      mutate: string[];
      thresholds: { break: number };
    };

    expect(config.mutate.some((pattern) => pattern.startsWith('src/app/core/'))).toBe(true);
    expect(typeof config.thresholds.break).toBe('number');
    expect(config.thresholds.break).toBeGreaterThan(0);
  });

  it('AC-10: .gitignore contains /stryker and /reports', () => {
    const content = readFileSync(resolve(root, '.gitignore'), 'utf8');

    expect(content).toContain('/stryker');
    expect(content).toContain('/reports');
  });
});
