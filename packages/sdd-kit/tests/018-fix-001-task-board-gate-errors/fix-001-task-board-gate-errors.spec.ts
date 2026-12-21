// spec: 018-fix-001-task-board-gate-errors
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const GATE = resolve(ROOT, 'packages', 'sdd-kit', 'src', 'sdd-gate.mjs');

const STORE_SPEC = resolve(
  ROOT,
  'apps',
  'web',
  'src',
  'app',
  'entities',
  'task',
  'state',
  'task-store.spec.ts',
);
const BOARD_SPEC = resolve(
  ROOT,
  'apps',
  'web',
  'src',
  'app',
  'features',
  'task-board',
  'ui',
  'task-board.spec.ts',
);
const E2E_SPEC = resolve(ROOT, 'e2e', '001-task-board', 'task-board.spec.ts');
const BASELINE = resolve(ROOT, 'packages', 'sdd-kit', 'test-count-baseline.json');

const TEST_DECLARATION = /(^|[^\w.])(it|test)(\.(each|skip|only|concurrent|failing)\s*\()?\s*\(/g;

function acLabels(file: string): number[] {
  const ids = new Set<number>();
  for (const match of readFileSync(file, 'utf8').matchAll(/\bAC-(\d+)/g)) {
    ids.add(Number(match[1]));
  }
  return [...ids].sort((a, b) => a - b);
}

function testCount(file: string): number {
  return [...readFileSync(file, 'utf8').matchAll(TEST_DECLARATION)].length;
}

describe('018 — Fix sdd:gate errors for 001-task-board', () => {
  it('AC-1: task-store.spec.ts labels the store-level criteria', () => {
    expect(acLabels(STORE_SPEC)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('AC-2: task-board.spec.ts labels AC-1..AC-7', () => {
    expect(acLabels(BOARD_SPEC)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('AC-3: e2e/task-board.spec.ts labels AC-1..AC-7', () => {
    expect(acLabels(E2E_SPEC)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('AC-4: e2e/task-board.spec.ts points at the 001-task-board spec', () => {
    const head = readFileSync(E2E_SPEC, 'utf8').split(/\r?\n/).slice(0, 20).join('\n');

    expect(head).toMatch(/\/\/\s*spec:\s*.*001-task-board/);
    expect(head).not.toMatch(/\/\/\s*spec:\s*(?!.*001-task-board)\S/);
  });

  it('AC-5: baseline matches the real test count', () => {
    const baseline = JSON.parse(readFileSync(BASELINE, 'utf8')) as Record<string, number>;

    expect(baseline['apps/web/src/app/entities/task/state/task-store.spec.ts']).toBe(
      testCount(STORE_SPEC),
    );
    expect(baseline['apps/web/src/app/features/task-board/ui/task-board.spec.ts']).toBe(
      testCount(BOARD_SPEC),
    );
    expect(baseline['e2e/001-task-board/task-board.spec.ts']).toBe(testCount(E2E_SPEC));
  });

  it('AC-6: sdd:gate reports no errors about 001-task-board', () => {
    const result = spawnSync(process.execPath, [GATE], { encoding: 'utf8' });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;

    expect(output).not.toMatch(/001-task-board/);
  });

  it('AC-7: every test file of 001 declares the spec and carries AC labels', () => {
    for (const file of [STORE_SPEC, BOARD_SPEC, E2E_SPEC]) {
      const text = readFileSync(file, 'utf8');

      expect(text.split(/\r?\n/)[0], file).toMatch(/\/\/\s*spec:/);
      expect(acLabels(file).length, file).toBeGreaterThan(0);
    }
  });
});
