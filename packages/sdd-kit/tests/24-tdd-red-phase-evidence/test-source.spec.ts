// spec: 24-tdd-red-phase-evidence
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

// @ts-expect-error — .mjs модуль без декларации типов
import { codeOnly } from '../../src/test-source.mjs';
// @ts-expect-error — .mjs модуль без декларации типов
import { countTests } from '../../src/count-tests.mjs';
// @ts-expect-error — .mjs модуль без декларации типов
import { checkTestCountBaseline } from '../../src/sdd-gate.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const BASELINE_PATH = join(REPO_ROOT, 'packages', 'sdd-kit', 'test-count-baseline.json');
const TEST_ROOTS = ['apps/web/src', 'e2e', 'packages/sdd-kit/tests'];

function collectTestFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectTestFiles(path, found);
    } else if (/\.(spec|test)\.ts$/.test(entry.name)) {
      found.push(path);
    }
  }
  return found;
}

describe('024 — Снимок кода без строк и комментариев', () => {
  it('AC-6: codeOnly скрывает однострочные и блочные комментарии', () => {
    const text = "const a = 1; // it('hidden')\n/* test('hidden') */ const b = 2;\n";
    const code = codeOnly(text);

    expect(code).not.toContain('hidden');
    expect(code).toContain('const a = 1;');
    expect(code).toContain('const b = 2;');
  });

  it('AC-6: codeOnly скрывает содержимое строковых литералов с экранированием', () => {
    const text = "const a = 'it(\\'x\\')'; const b = \"test('y')\";\n";
    const code = codeOnly(text);

    expect(code).not.toContain('x');
    expect(code).not.toContain('y');
    expect(code).toContain('const a =');
    expect(code).toContain('const b =');
  });

  it('AC-6: codeOnly скрывает шаблонный литерал, но сохраняет код внутри ${…}', () => {
    const text = "const s = `it('hidden') ${value} test('hidden2')`;\n";
    const code = codeOnly(text);

    expect(code).not.toContain('hidden');
    expect(code).toContain('value');
  });

  it('AC-6: codeOnly сохраняет длину текста и номера строк', () => {
    const text = "const a = 1; // comment\nconst b = 'x';\n\nconst c = 3;\n";
    const code = codeOnly(text);

    expect(code.length).toBe(text.length);
    expect(code.split('\n').length).toBe(text.split('\n').length);
    expect(code.split('\n')[0]).toContain('const a = 1;');
    expect(code.split('\n')[2].trim()).toBe('');
  });

  it('AC-6: count-tests.mjs использует codeOnly и parseRoot из spec-parse.mjs', () => {
    const source = readFileSync(
      join(REPO_ROOT, 'packages', 'sdd-kit', 'src', 'count-tests.mjs'),
      'utf8',
    );

    expect(source).toContain("from './test-source.mjs'");
    expect(source).toContain('codeOnly');
    expect(source).toMatch(/import\s*\{[^}]*parseRoot[^}]*}\s*from\s*'\.\/spec-parse\.mjs'/);
    expect(source).not.toMatch(/function\s+parseRoot\s*\(/);
  });

  it('AC-7: countTests не считает it( в комментариях и строковых литералах', () => {
    const source = [
      "// it('в комментарии', () => {});",
      'const fixture = "it(\'в строке\', () => {});";',
      "it('настоящий тест', () => {",
      '  expect(value).toBe(1);',
      '});',
      '',
    ].join('\n');

    expect(countTests(source)).toBe(1);
  });

  it('AC-7: baseline пересобран новым счётчиком', () => {
    const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Record<string, number>;

    for (const root of TEST_ROOTS) {
      for (const file of collectTestFiles(join(REPO_ROOT, root))) {
        const rel = file.slice(REPO_ROOT.length + 1).replaceAll('\\', '/');
        expect(baseline[rel], rel).toBe(countTests(readFileSync(file, 'utf8')));
      }
    }
  });

  it('AC-7: гейт падает при уменьшении числа тестов в файле', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sdd-count-gate-'));
    try {
      const file = join(root, 'packages', 'sdd-kit', 'tests', '24-sample', 'sample.spec.ts');
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, "it('one', () => { expect(value).toBe(1); });\n");
      const baselineDir = join(root, 'packages', 'sdd-kit');
      writeFileSync(
        join(baselineDir, 'test-count-baseline.json'),
        JSON.stringify({ 'packages/sdd-kit/tests/24-sample/sample.spec.ts': 2 }),
      );

      const errors = await checkTestCountBaseline(root);

      expect(errors.join('\n')).toContain('в baseline 2');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
