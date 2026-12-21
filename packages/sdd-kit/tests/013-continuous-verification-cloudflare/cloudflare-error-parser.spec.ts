// spec: 013-continuous-verification-cloudflare
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

// Скрипт — .mjs без деклараций типов, поэтому импортируем через createRequire:
// static `import` не типизирован, а `require()` запрещён правилом no-require-imports.
// Путь считается от cwd (корень репозитория): под `ng test` `import.meta.url`
// указывает на виртуальный бандл в корне, а не на файл теста.
const nodeRequire = createRequire(import.meta.url);
const { parseLogs } = nodeRequire(
  resolve(process.cwd(), 'packages', 'sdd-kit', 'src', 'cloudflare-error-parser.mjs'),
) as {
  parseLogs: (log: string) => { type: string; content: string };
};

describe('cloudflare-error-parser', () => {
  it('extracts screenshot path from log (AC-3)', () => {
    const log = 'Some test failed. Screenshot saved at: /path/to/error.png';
    const result = parseLogs(log);
    expect(result).toEqual({
      type: 'screenshot',
      content: '/path/to/error.png',
    });
  });

  it('extracts multi-line stack trace (AC-3)', () => {
    const log = `Test failed.\nError: Something went wrong\n    at Object.<anonymous> (/path/to/file.js:10:5)`;
    const result = parseLogs(log);
    expect(result).toEqual({
      type: 'stacktrace',
      content: 'Something went wrong\n    at Object.<anonymous> (/path/to/file.js:10:5)',
    });
  });
});
