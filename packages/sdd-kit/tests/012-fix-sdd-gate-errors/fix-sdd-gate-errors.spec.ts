// spec: 012-fix-sdd-gate-errors
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = process.cwd();
const GATE = resolve(ROOT, 'packages', 'sdd-kit', 'src', 'sdd-gate.mjs');
const TEST_FILE_PATTERN = /\.(spec|test)\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const SPEC_DECLARATION = /^[ \t]*\/\/[ \t]*spec:/;
const AC_LABEL = /\bAC-\d+/;

/** Рекурсивный обход каталога: тестовые файлы и tasks.md спек. */
function walk(dir: string, accept: (file: string) => boolean): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') {
      continue;
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...walk(full, accept));
    } else if (entry.isFile() && accept(full)) {
      found.push(full);
    }
  }
  return found;
}

function testFiles(): string[] {
  return [
    ...walk(join(ROOT, 'apps', 'web', 'src'), (f) => TEST_FILE_PATTERN.test(f)),
    ...walk(join(ROOT, 'e2e'), (f) => TEST_FILE_PATTERN.test(f)),
    ...walk(join(ROOT, 'packages', 'sdd-kit', 'tests'), (f) => TEST_FILE_PATTERN.test(f)),
  ];
}

describe('012 — Исправление глобальных ошибок sdd:gate', () => {
  it('AC-1: every test file with AC labels declares its spec in the first 20 lines', () => {
    const offenders: string[] = [];

    for (const file of testFiles()) {
      const text = readFileSync(file, 'utf8');
      if (!AC_LABEL.test(text)) {
        continue;
      }
      const head = text.split(/\r?\n/).slice(0, 20).join('\n');
      if (!SPEC_DECLARATION.test(head)) {
        offenders.push(file.replaceAll('\\', '/'));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('AC-2: every task in tasks.md references an acceptance criterion', () => {
    const offenders: string[] = [];

    for (const tasksPath of walk(join(ROOT, 'specs'), (f) => f.endsWith('tasks.md'))) {
      const lines = readFileSync(tasksPath, 'utf8').split(/\r?\n/);
      lines.forEach((line, index) => {
        if (/^\s*-\s*\[[ xX]\]\s/.test(line) && !AC_LABEL.test(line)) {
          offenders.push(`${tasksPath.replaceAll('\\', '/')}:${index + 1}`);
        }
      });
    }

    expect(offenders).toEqual([]);
  });

  it('AC-3: AGENTS.md has no literal 40+ char copies of SKILL.md lines', () => {
    const normalize = (line: string): string => line.trim().replace(/\s+/g, ' ');
    const isReference = (line: string): boolean =>
      line.includes('SKILL.md') || line.includes('AGENTS.md');

    const skillLines = new Set(
      readFileSync(resolve(ROOT, '.opencode', 'skills', 'sdd', 'SKILL.md'), 'utf8')
        .split(/\r?\n/)
        .map(normalize)
        .filter((line) => line.length >= 40 && !isReference(line)),
    );
    const duplicates = readFileSync(resolve(ROOT, 'AGENTS.md'), 'utf8')
      .split(/\r?\n/)
      .map(normalize)
      .filter((line) => line.length >= 40 && !isReference(line) && skillLines.has(line));

    expect(duplicates).toEqual([]);
  });

  it('AC-4: sdd:gate reports zero errors', () => {
    const result = spawnSync(process.execPath, [GATE], { encoding: 'utf8' });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;

    expect(result.status, output).toBe(0);
    expect(output).toContain('sdd-gate: спеки в порядке');
    expect(output).not.toContain('✖');
  });
});
