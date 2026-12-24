// spec: 24-tdd-red-phase-evidence
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// @ts-expect-error — .mjs модуль без декларации типов
import { checkTestAssertions } from '../../src/sdd-gate.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const TEST_FILE = 'packages/sdd-kit/tests/24-sample/sample.spec.ts';

function makeRoot(testSource: string): string {
  const root = mkdtempSync(join(tmpdir(), 'sdd-assertions-'));
  const file = join(root, TEST_FILE);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, testSource);
  return root;
}

async function errorsFor(testSource: string): Promise<string[]> {
  const root = makeRoot(testSource);
  try {
    return await checkTestAssertions(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('024 — Утверждения в тестовых файлах', () => {
  it('AC-4: файл с AC-метками без expect( — ошибка', async () => {
    const source = [
      '// spec: 24-sample',
      "describe('sample', () => {",
      "  it('AC-1: works', () => {",
      '    const value = 1;',
      '  });',
      '});',
      '',
    ].join('\n');

    const errors = await errorsFor(source);

    expect(errors.join('\n')).toContain(TEST_FILE);
    expect(errors.join('\n')).toContain('expect(');
  });

  it('AC-4: файл с expect( в коде не даёт ошибки', async () => {
    const source = [
      '// spec: 24-sample',
      "describe('sample', () => {",
      "  it('AC-1: works', () => {",
      '    expect(value).toBe(1);',
      '  });',
      '});',
      '',
    ].join('\n');

    expect(await errorsFor(source)).toEqual([]);
  });

  it('AC-5: пустышка expect(true).toBe(true) — ошибка с путём и номером строки', async () => {
    const source = [
      '// spec: 24-sample',
      "describe('sample', () => {",
      "  it('AC-1: works', () => {",
      '    expect(true).toBe(true);',
      '  });',
      '});',
      '',
    ].join('\n');

    const errors = await errorsFor(source);
    const text = errors.join('\n');

    expect(text).toContain(TEST_FILE);
    expect(text).toContain('строка 4');
  });

  it('AC-5: пустышка внутри строкового литерала фикстуры ошибкой не считается', async () => {
    const source = [
      '// spec: 24-sample',
      "describe('sample', () => {",
      "  it('AC-1: works', () => {",
      "    const fixture = 'expect(true).toBe(true);';",
      '    expect(fixture.length).toBeGreaterThan(0);',
      '  });',
      '});',
      '',
    ].join('\n');

    expect(await errorsFor(source)).toEqual([]);
  });

  it('AC-5: реальный мета-тест с пустышками в фикстурах не даёт ошибок', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sdd-assertions-real-'));
    try {
      const target = join(
        root,
        'packages',
        'sdd-kit',
        'tests',
        '7-test-quality-gates',
        'test-quality-gates.spec.ts',
      );
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(
        target,
        readFileSync(
          join(
            REPO_ROOT,
            'packages',
            'sdd-kit',
            'tests',
            '7-test-quality-gates',
            'test-quality-gates.spec.ts',
          ),
          'utf8',
        ),
      );

      const errors = await checkTestAssertions(root);

      expect(errors).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
