// spec: 13-continuous-verification-cloudflare
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Парсер импортируется напрямую, а не через CLI: `main()` скрипта пишет в
// `specs/013-*/tasks.md`, и вызов через `execSync` мутировал бы репозиторий
// из теста и ломал разбор stdout (лишняя строка «Successfully updated»).
const nodeRequire = createRequire(import.meta.url);
const { parseLogs } = nodeRequire(
  resolve(process.cwd(), 'packages', 'sdd-kit', 'src', 'cloudflare-error-parser.mjs'),
) as {
  parseLogs: (log: string) => { type: string; content: string };
};

const CI_WORKFLOW = resolve(process.cwd(), '.github', 'workflows', 'ci.yml');
const PARSER = resolve(process.cwd(), 'packages', 'sdd-kit', 'src', 'cloudflare-error-parser.mjs');

describe('cloudflare-error-parser (AC-1..AC-4)', () => {
  it('AC-1: preview deploy runs on pull_request to main and verify runs in ci.yml', () => {
    const workflow = readFileSync(CI_WORKFLOW, 'utf8');

    expect(workflow).toContain('pull_request');
    expect(workflow).toContain('deploy-preview');
    expect(workflow).toContain('wrangler pages deploy');
    expect(workflow).toContain('npm run verify');
  });

  it('AC-3: extracts screenshot path when present', () => {
    const result = parseLogs('Test failed\nScreenshot saved at: /tmp/error.png\nOther logs');

    expect(result.type).toBe('screenshot');
    expect(result.content).toBe('/tmp/error.png');
  });

  it('AC-3: extracts stack trace when screenshot is absent', () => {
    const result = parseLogs('Test failed\nError: boom\n    at file.js:1:1\n');

    expect(result.type).toBe('stacktrace');
    expect(result.content).toContain('boom');
  });

  it('AC-2: e2e runs against the preview instance URL from BASE_URL', () => {
    const config = readFileSync(resolve(process.cwd(), 'playwright.config.ts'), 'utf8');
    const sddVerify = readFileSync(
      resolve(process.cwd(), '.opencode', 'agents', 'sdd-verify.md'),
      'utf8',
    );

    // Механизм: baseURL Playwright берётся из BASE_URL, иначе — локальный сервер.
    expect(config).toContain("process.env['BASE_URL']");
    expect(config).toContain('baseURL: BASE_URL');
    // Агент обязан знать про этот контракт, иначе preview-URL не применится.
    expect(sddVerify).toContain('BASE_URL');
  });

  it('AC-4: parser marks pending tasks as [blocked] and appends the error block', () => {
    // CLI пишет в `specs/013-*/tasks.md` относительно cwd — запускаем в
    // изолированном каталоге, чтобы не мутировать репозиторий.
    const root = mkdtempSync(join(tmpdir(), 'cf-parser-'));
    const tasksDir = join(root, 'specs', '13-continuous-verification-cloudflare');
    mkdirSync(tasksDir, { recursive: true });
    const tasksPath = join(tasksDir, 'tasks.md');
    writeFileSync(tasksPath, '# Задачи\n\n- [ ] 1. Первая задача\n');

    try {
      const result = spawnSync(process.execPath, [PARSER], {
        cwd: root,
        encoding: 'utf8',
        input: 'Test failed\nError: boom\n',
      });
      expect(result.status, result.stderr).toBe(0);

      const tasks = readFileSync(tasksPath, 'utf8');
      expect(tasks).toContain('- [blocked] 1. Первая задача');
      expect(tasks).not.toContain('- [ ]');
      expect(tasks).toContain('## Production Environment Error');
      expect(tasks).toContain('boom');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
