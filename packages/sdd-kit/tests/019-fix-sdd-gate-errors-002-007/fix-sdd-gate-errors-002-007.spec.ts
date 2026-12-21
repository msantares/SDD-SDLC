// spec: 019-fix-sdd-gate-errors-002-007
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const GATE = resolve(ROOT, 'packages', 'sdd-kit', 'src', 'sdd-gate.mjs');

const SPECS = [
  '002-sdd-guardrails',
  '003-single-source-regulation',
  '004-agent-model',
  '005-sdlc-workflow',
  '006-agent-handoff',
  '007-test-quality-gates',
] as const;

const TASK_LINE = /^\s*-\s*\[[ xX]\]\s+\d+\./;

/** Номера AC, объявленные в разделе «Критерии приёмки» спеки. */
function declaredAc(dir: string): number[] {
  const spec = readFileSync(resolve(ROOT, 'specs', dir, 'spec.md'), 'utf8');
  return [...spec.matchAll(/^\s*-\s+\*\*AC-(\d+)\.\*\*/gm)].map((match) => Number(match[1]));
}

function acNumbersInTasks(dir: string): number[] {
  const tasks = readFileSync(resolve(ROOT, 'specs', dir, 'tasks.md'), 'utf8');
  return [...new Set([...tasks.matchAll(/\bAC-(\d+)/g)].map((match) => Number(match[1])))].sort(
    (a, b) => a - b,
  );
}

function specStatus(dir: string): string {
  return (
    /^\s*status:\s*(\S+)\s*$/m.exec(
      readFileSync(resolve(ROOT, 'specs', dir, 'spec.md'), 'utf8'),
    )?.[1] ?? ''
  );
}

describe('019 — Fix sdd:gate errors for 002-007', () => {
  it('AC-1: tasks.md of 002-007 are numbered, closed and reference ACs', () => {
    for (const dir of SPECS) {
      const lines = readFileSync(resolve(ROOT, 'specs', dir, 'tasks.md'), 'utf8')
        .split(/\r?\n/)
        .filter((line) => TASK_LINE.test(line));

      expect(lines.length, dir).toBeGreaterThan(0);
      // Непрерывная нумерация от 1.
      lines.forEach((line, index) => {
        expect(line, `${dir} задача ${index + 1}`).toMatch(
          new RegExp(`^\\s*-\\s*\\[[ xX]\\]\\s+${index + 1}\\.`),
        );
        // Ссылка на AC есть у каждой задачи.
        expect(line, `${dir} задача ${index + 1} без AC`).toMatch(/\bAC-\d+/);
      });
      // Все AC спеки упомянуты задачами.
      const covered = acNumbersInTasks(dir);
      for (const ac of declaredAc(dir)) {
        expect(covered, `${dir}: AC-${ac} не упомянут в tasks.md`).toContain(ac);
      }
    }
  });

  it('AC-2: spec status is implemented when all tasks are closed', () => {
    for (const dir of SPECS) {
      const tasks = readFileSync(resolve(ROOT, 'specs', dir, 'tasks.md'), 'utf8');
      const open = (tasks.match(/^\s*-\s*\[ \]\s+\d+\./gm) ?? []).length;

      expect(open, `${dir} есть открытые задачи`).toBe(0);
      expect(specStatus(dir), dir).toBe('implemented');
    }
  });

  it('AC-3: test files declare the spec they belong to', () => {
    const expected: Record<string, string> = {
      'packages/sdd-kit/tests/002-sdd-guardrails/test-toolchain.spec.ts': '002-sdd-guardrails',
      'packages/sdd-kit/tests/003-single-source-regulation/docs.spec.ts':
        '003-single-source-regulation',
      'packages/sdd-kit/tests/004-agent-model/agent-model.spec.ts': '004-agent-model',
      'packages/sdd-kit/tests/004-agent-model/codeowners.spec.ts': '004-agent-model',
      'packages/sdd-kit/tests/005-sdlc-workflow/sdlc-workflow.spec.ts': '005-sdlc-workflow',
      'packages/sdd-kit/tests/006-agent-handoff/agent-handoff.spec.ts': '006-agent-handoff',
      'packages/sdd-kit/tests/007-test-quality-gates/test-quality-gates.spec.ts':
        '007-test-quality-gates',
    };

    for (const [file, spec] of Object.entries(expected)) {
      const head = readFileSync(resolve(ROOT, file), 'utf8').split(/\r?\n/).slice(0, 20).join('\n');

      expect(head, file).toMatch(
        new RegExp(`//\\s*spec:\\s*${spec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
      );
    }
  });

  it('AC-4: baseline matches the real test count', () => {
    const baseline = JSON.parse(
      readFileSync(resolve(ROOT, 'packages', 'sdd-kit', 'test-count-baseline.json'), 'utf8'),
    ) as Record<string, number>;
    const declaration = /(^|[^\w.])(it|test)(\.(each|skip|only|concurrent|failing)\s*\()?\s*\(/g;

    for (const file of [
      'packages/sdd-kit/tests/004-agent-model/agent-model.spec.ts',
      'packages/sdd-kit/tests/005-sdlc-workflow/sdlc-workflow.spec.ts',
      'packages/sdd-kit/tests/006-agent-handoff/agent-handoff.spec.ts',
      'packages/sdd-kit/tests/007-test-quality-gates/test-quality-gates.spec.ts',
    ]) {
      const actual = [...readFileSync(resolve(ROOT, file), 'utf8').matchAll(declaration)].length;

      expect(baseline[file], file).toBe(actual);
    }
  });

  it('AC-5: sdd:gate reports no errors about 002-007', () => {
    const result = spawnSync(process.execPath, [GATE], { encoding: 'utf8' });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;

    for (const dir of SPECS) {
      expect(output, dir).not.toContain(dir);
    }
  });

  it('AC-6: ACs of 002-007 are mentioned in test titles', () => {
    // Метки собираем по всем файлам, объявляющим одну из спек 002-007,
    // а не по фиксированному списку: AC одной спеки могут покрывать
    // несколько тестовых файлов (например, 002 — и 002-test-toolchain, и sdd-gate).
    const labels = new Set<number>();

    for (const file of testFiles()) {
      const text = readFileSync(file, 'utf8');
      const head = text.split(/\r?\n/).slice(0, 20).join('\n');
      const declared = SPECS.some((dir) => head.includes(dir));
      if (!declared) {
        continue;
      }
      for (const match of text.matchAll(/\bAC-(\d+)/g)) {
        labels.add(Number(match[1]));
      }
    }

    for (const dir of SPECS) {
      for (const ac of declaredAc(dir)) {
        expect(labels.has(ac), `${dir}: AC-${ac} нет ни в одном тесте`).toBe(true);
      }
    }
  });
});

function testFiles(): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = resolve(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(spec|test)\.ts$/.test(entry.name)) {
        found.push(full);
      }
    }
  };
  for (const dir of [
    resolve(ROOT, 'apps', 'web', 'src'),
    resolve(ROOT, 'e2e'),
    resolve(ROOT, 'packages', 'sdd-kit', 'tests'),
  ]) {
    walk(dir);
  }
  return found;
}
