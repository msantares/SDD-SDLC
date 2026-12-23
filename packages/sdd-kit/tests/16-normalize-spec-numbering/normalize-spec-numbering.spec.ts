// spec: 16-normalize-spec-numbering
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// @ts-expect-error — .mjs модуль без декларации типов
import { extractSpecIdFromDirName, isValidSpecDirName } from '../../src/spec-parse.mjs';

const SPECS_DIR = resolve(process.cwd(), 'specs');

function specDirs(): string[] {
  return readdirSync(SPECS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && isValidSpecDirName(entry.name))
    .map((entry) => entry.name);
}

describe('016 — Нормализация числовых префиксов спецификаций', () => {
  it('AC-1: number 1 belongs only to 1-task-board; 13, 14, 15 exist', () => {
    const dirs = specDirs();
    const withNumber1 = dirs.filter((name) => extractSpecIdFromDirName(name) === '1');

    expect(withNumber1).toEqual(['1-task-board']);
    expect(existsSync(resolve(SPECS_DIR, '13-continuous-verification-cloudflare', 'spec.md'))).toBe(
      true,
    );
    expect(existsSync(resolve(SPECS_DIR, '14-signal-state-testing-guide', 'spec.md'))).toBe(true);
    expect(existsSync(resolve(SPECS_DIR, '15-tdd-lifecycle-guard', 'spec.md'))).toBe(true);
  });

  it('AC-2: 1-task-board keeps its prefix', () => {
    expect(existsSync(resolve(SPECS_DIR, '1-task-board', 'spec.md'))).toBe(true);
  });

  it('AC-3: no stale references to old folder names in tasks.md and plan.md', () => {
    const stale = [
      '013-fix-sdd-gate-errors',
      '014-fix-sdd-gate-references',
      '015-fix-1-task-board',
    ];
    const offenders: string[] = [];

    for (const dir of specDirs()) {
      for (const file of ['tasks.md', 'plan.md']) {
        const path = resolve(SPECS_DIR, dir, file);
        if (!existsSync(path)) {
          continue;
        }
        const content = readFileSync(path, 'utf8');
        for (const name of stale) {
          if (content.includes(name)) {
            offenders.push(`${dir}/${file} → ${name}`);
          }
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('AC-4: spec.md id matches the folder prefix', () => {
    const mismatches: string[] = [];

    for (const dir of specDirs()) {
      const path = resolve(SPECS_DIR, dir, 'spec.md');
      if (!existsSync(path)) {
        continue;
      }
      const content = readFileSync(path, 'utf8');
      const id = /^\s*id:\s*(\S+)\s*$/m.exec(content)?.[1];
      const prefix = dir.split('-')[0];
      if (id !== undefined && id !== prefix && !id.startsWith(prefix)) {
        mismatches.push(`${dir}: id=${id}`);
      }
    }

    expect(mismatches).toEqual([]);
  });
});
