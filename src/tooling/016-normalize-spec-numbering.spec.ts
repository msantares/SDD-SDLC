// spec: 016-normalize-spec-numbering
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SPECS_DIR = resolve(process.cwd(), 'specs');

function specDirs(): string[] {
  return readdirSync(SPECS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d{3}/.test(entry.name))
    .map((entry) => entry.name);
}

describe('016 — Нормализация числовых префиксов спецификаций', () => {
  it('AC-1: duplicate 001 prefixes were renamed to 013, 014, 015', () => {
    const dirs = specDirs();
    const withPrefix001 = dirs.filter((name) => name.startsWith('001'));

    expect(withPrefix001).toEqual(['001-task-board']);
    expect(existsSync(resolve(SPECS_DIR, '013-continuous-verification-cloudflare', 'spec.md'))).toBe(
      true,
    );
    expect(existsSync(resolve(SPECS_DIR, '014-signal-state-testing-guide', 'spec.md'))).toBe(true);
    expect(existsSync(resolve(SPECS_DIR, '015-tdd-lifecycle-guard', 'spec.md'))).toBe(true);
  });

  it('AC-2: 001-task-board keeps its prefix', () => {
    expect(existsSync(resolve(SPECS_DIR, '001-task-board', 'spec.md'))).toBe(true);
  });

  it('AC-3: no stale references to old folder names in tasks.md and plan.md', () => {
    const stale = ['013-fix-sdd-gate-errors', '014-fix-sdd-gate-references', '015-fix-001-task-board'];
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
      if (dir === '000-template') {
        continue; // шаблон, id=NNN по определению
      }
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
