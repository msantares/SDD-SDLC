// spec: 017-fix-sdd-gate-references
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = process.cwd();
const SPECS_DIR = resolve(ROOT, 'specs');
const GATE = resolve(ROOT, 'scripts', 'sdd-gate.mjs');

const TASK_LINE = /^\s*-\s*\[[ xX]\]\s+(\d+)\./;

/** Номера AC, на которые ссылается задача; `null` — задач без ссылок. */
function taskAcNumbers(line: string): number[] {
  return [...line.matchAll(/\bAC-(\d+)/g)].map((match) => Number(match[1]));
}

function tasksOf(dir: string): string[] {
  return readFileSync(join(SPECS_DIR, dir, 'tasks.md'), 'utf8')
    .split(/\r?\n/)
    .filter((line) => TASK_LINE.test(line));
}

describe('017 — Fix SDD Gate References', () => {
  it('AC-1: every task of 011-modular-documentation references an AC', () => {
    const tasks = tasksOf('011-modular-documentation');

    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.filter((line) => taskAcNumbers(line).length === 0)).toEqual([]);
  });

  it('AC-2: every task of 012-fix-sdd-gate-errors references an AC', () => {
    const tasks = tasksOf('012-fix-sdd-gate-errors');

    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.filter((line) => taskAcNumbers(line).length === 0)).toEqual([]);
  });

  it('AC-3: every task of 016-normalize-spec-numbering references an AC', () => {
    const tasks = tasksOf('016-normalize-spec-numbering');

    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.filter((line) => taskAcNumbers(line).length === 0)).toEqual([]);
  });

  it('AC-4: tasks 1-8 of 001-task-board reference their own criterion', () => {
    const tasks = tasksOf('001-task-board');

    expect(tasks).toHaveLength(8);
    tasks.forEach((line, index) => {
      const numbers = taskAcNumbers(line);
      expect(numbers, `задача ${index + 1} без ссылки на AC`).not.toHaveLength(0);
      expect(numbers).toContain(index + 1);
    });
  });

  it('AC-5: every task of 002-sdd-guardrails references an AC', () => {
    const tasks = tasksOf('002-sdd-guardrails');

    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.filter((line) => taskAcNumbers(line).length === 0)).toEqual([]);
  });

  it('AC-6: all other specs reference ACs from their tasks', () => {
    const offenders: string[] = [];

    for (const entry of readdirSync(SPECS_DIR, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === '000-template') {
        continue;
      }
      const tasksPath = join(SPECS_DIR, entry.name, 'tasks.md');
      if (!tasksPath.endsWith('tasks.md')) {
        continue;
      }
      for (const line of readFileSync(tasksPath, 'utf8').split(/\r?\n/)) {
        if (TASK_LINE.test(line) && taskAcNumbers(line).length === 0) {
          offenders.push(`${entry.name}: ${line.trim().slice(0, 60)}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('AC-7: sdd:gate reports no missing-reference errors for these specs', () => {
    const result = spawnSync(process.execPath, [GATE], { encoding: 'utf8' });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;

    // Ошибки «задача без ссылки на AC» и «AC не упомянут» по файлам AC-1..AC-5.
    for (const dir of [
      '011-modular-documentation',
      '012-fix-sdd-gate-errors',
      '016-normalize-spec-numbering',
      '001-task-board',
      '002-sdd-guardrails',
    ]) {
      expect(output).not.toMatch(new RegExp(`tasks\\.md.*${dir}`));
      expect(output).not.toMatch(new RegExp(`${dir}.*tasks\\.md`));
    }
  });
});
