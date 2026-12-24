// spec: 26-dev-tools-tests
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { isAbsolute, join, resolve, sep } from 'node:path';

// @ts-expect-error — .mjs модуль без декларации типов
import {
  GIT_FORBIDDEN_ARGS,
  MAX_OUTPUT,
  SHELL_METACHARS,
  asStringArray,
  isSafeArg,
  resolveInsideProject,
  truncate,
} from '../../src/dev-tools-guard.mjs';

const PLUGIN = resolve(process.cwd(), '.opencode', 'plugins', 'dev-tools.ts');
const GUARD = resolve(process.cwd(), 'packages', 'sdd-kit', 'src', 'dev-tools-guard.mjs');

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

describe('AC-1: чистые функции вынесены в dev-tools-guard.mjs', () => {
  it('AC-1: guard-модуль не зависит от @opencode/plugin', () => {
    const source = read(GUARD);
    // Единственный допустимый импорт — `node:*` (модуль не тянет рантайм OpenCode).
    const imports = [...source.matchAll(/^import\s.*from\s+'([^']+)'/gm)].map((m) => m[1]);

    expect(source).not.toContain('@opencode/plugin');
    expect(
      imports.every((spec) => spec.startsWith('node:')),
      imports.join(', '),
    ).toBe(true);
    expect(source).toMatch(/export\s+(function|const)/);
  });

  it('AC-1: плагин импортирует guard-модуль и не объявляет перенесённые сущности', () => {
    const source = read(PLUGIN);

    expect(source).toContain('packages/sdd-kit/src/dev-tools-guard.mjs');
    expect(source).not.toMatch(/function\s+truncate\b/);
    expect(source).not.toMatch(/function\s+isSafeArg\b/);
    expect(source).not.toMatch(/function\s+resolveInsideProject\b/);
    expect(source).not.toMatch(/function\s+asStringArray\b/);
    expect(source).not.toMatch(/const\s+GIT_FORBIDDEN_ARGS\b/);
    expect(source).not.toMatch(/const\s+SHELL_METACHARS\b/);
    // Рантайм-часть плагина не тронута.
    expect(source).toContain('Plugin.define');
    expect(source).toContain('function findOnPath');
  });
});

describe('AC-2: resolveInsideProject держит путь внутри корня', () => {
  // Реальные пути: POSIX-строки не резолвятся в Windows-рантайме (`resolve`
  // добавляет диск), поэтому корень берётся из `resolve('project')`.
  const ROOT = resolve('project');

  it('AC-2: отклоняет выход за корень через .. и абсолютный путь вне корня', () => {
    expect(resolveInsideProject(ROOT, 'src/../..')).toBeNull();
    expect(resolveInsideProject(ROOT, '..')).toBeNull();
    expect(resolveInsideProject(ROOT, '../outside.txt')).toBeNull();
    expect(resolveInsideProject(ROOT, resolve(ROOT, '..', 'other.txt'))).toBeNull();
  });

  it('AC-2: принимает пути внутри корня и сам корень', () => {
    expect(resolveInsideProject(ROOT, 'src/app/app.ts')).toBe(join(ROOT, 'src/app/app.ts'));
    expect(resolveInsideProject(ROOT, '.')).toBe(ROOT);
    expect(resolveInsideProject(ROOT, 'src/../src/app.ts')).toBe(join(ROOT, 'src/app.ts'));
    expect(resolveInsideProject(ROOT, 'src').startsWith(ROOT + sep)).toBe(true);
    expect(isAbsolute(resolveInsideProject(ROOT, 'src/app/app.ts'))).toBe(true);
  });

  it('AC-2: нормализует хвостовой разделитель', () => {
    expect(resolveInsideProject(ROOT, 'src/')).toBe(join(ROOT, 'src'));
  });
});

describe('AC-3: isSafeArg отсекает метасимволы и опции', () => {
  it('AC-3: отклоняет пустую строку и строку длиннее 500 символов', () => {
    expect(isSafeArg('')).toBe(false);
    expect(isSafeArg('a'.repeat(501))).toBe(false);
    expect(isSafeArg('a'.repeat(500))).toBe(true);
  });

  it('AC-3: отклоняет каждый метасимвол оболочки и перевод строки', () => {
    for (const meta of [';', '&', '|', '`', '$', '<', '>', '{', '}', '\n', '\r']) {
      expect(isSafeArg(`src/${meta}file.ts`), meta).toBe(false);
    }
    expect(SHELL_METACHARS.test('src/app.ts')).toBe(false);
  });

  it('AC-3: отклоняет аргумент, начинающийся с дефиса', () => {
    expect(isSafeArg('--stat')).toBe(false);
    expect(isSafeArg('-')).toBe(false);
  });

  it('AC-3: принимает обычные пути и глобы', () => {
    for (const path of [
      'apps/web/src/app/app.spec.ts',
      'packages/sdd-kit/tests/**/*.spec.ts',
      'docs/rules/dev_tools.md',
      'src/app/features/auth',
    ]) {
      expect(isSafeArg(path), path).toBe(true);
    }
  });
});

describe('AC-4: GIT_FORBIDDEN_ARGS закрывавет пишущие и запускающие опции', () => {
  it('AC-4: запрещённые опции git распознаются', () => {
    const forbidden = [
      '--output=/tmp/x',
      '--ext-diff',
      '--no-index',
      '--textconv',
      '--filters',
      '--exec=vi',
      '--edit-description',
      '--open-files-in-pager',
      '-O',
      '--paginate',
    ];

    for (const arg of forbidden) {
      expect(
        GIT_FORBIDDEN_ARGS.some((re: RegExp) => re.test(arg)),
        arg,
      ).toBe(true);
    }
  });

  it('AC-4: безопасные аргументы git не запрещены', () => {
    const allowed = ['--stat', '--', 'src/app/app.ts', '--name-only', '--oneline', '-1'];

    for (const arg of allowed) {
      expect(
        GIT_FORBIDDEN_ARGS.some((re: RegExp) => re.test(arg)),
        arg,
      ).toBe(false);
    }
  });
});

describe('AC-5: truncate режет вывод по долям лимита', () => {
  it('AC-5: строка не длиннее лимита возвращается без изменений', () => {
    expect(truncate('short', 100)).toBe('short');
    expect(truncate('a'.repeat(100), 100)).toBe('a'.repeat(100));
  });

  it('AC-5: длинная строка режется на 40% и 55% лимита с маркером', () => {
    const limit = 1000;
    const text = 'x'.repeat(5000);
    const result = truncate(text, limit);
    const headLen = Math.floor(limit * 0.4);
    const tailLen = Math.floor(limit * 0.55);
    const marker = `... [truncated ${text.length - headLen - tailLen} chars] ...`;

    expect(result.startsWith('x'.repeat(headLen))).toBe(true);
    expect(result.endsWith('x'.repeat(tailLen))).toBe(true);
    expect(result).toContain(marker);
    // Результат длиннее лимита на длину маркера — свойство текущей реализации.
    expect(result.length).toBe(headLen + tailLen + marker.length + 2);
  });

  it('AC-5: лимит по умолчанию — MAX_OUTPUT', () => {
    expect(MAX_OUTPUT).toBe(40_000);
    expect(truncate('y'.repeat(MAX_OUTPUT + 1))).toContain('[truncated');
  });
});

describe('AC-6: asStringArray нормализует вход инструмента', () => {
  it('AC-6: массив приводится к строкам, не-массив даёт пустой список', () => {
    expect(asStringArray(['a', 1, null])).toEqual(['a', '1', 'null']);
    expect(asStringArray(undefined)).toEqual([]);
    expect(asStringArray('a')).toEqual([]);
  });
});
