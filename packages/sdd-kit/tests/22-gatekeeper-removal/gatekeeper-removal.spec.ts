// spec: 22-gatekeeper-removal
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const WORKFLOWS_DIR = resolve(ROOT, '.github', 'workflows');
const THIS_FILE = resolve(fileURLToPath(import.meta.url));

function workflowFiles(): string[] {
  return readdirSync(WORKFLOWS_DIR).filter((name) => /\.ya?ml$/.test(name));
}

function readWorkflow(name: string): string {
  return readFileSync(join(WORKFLOWS_DIR, name), 'utf8');
}

function allWorkflows(): Record<string, string> {
  const result: Record<string, string> = {};
  for (const name of workflowFiles()) {
    result[name] = readWorkflow(name);
  }
  return result;
}

function packageScripts(): Record<string, string> {
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  };
  return pkg.scripts;
}

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.angular',
  'out-tsc',
  'coverage',
  'playwright-report',
  'test-results',
  'blob-report',
  'stryker',
  'reports',
  'specs',
  '.idea',
  '.vscode',
]);

/** Файлы репозитория (вне генерируемых и исторических каталогов), где встречается `needle`. */
function filesMentioning(needle: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) {
          walk(join(dir, entry.name));
        }
        continue;
      }
      const file = resolve(dir, entry.name);
      if (file === THIS_FILE) {
        continue;
      }
      let content: string;
      try {
        content = readFileSync(file, 'utf8');
      } catch {
        continue;
      }
      if (content.includes(needle)) {
        found.push(file.replaceAll('\\', '/'));
      }
    }
  };
  walk(ROOT);
  return found;
}

describe('022 — Один гейт: снятие gatekeeper и чистка CI', () => {
  it('AC-1: каталога gatekeeper/ и gatekeeper.yml нет, процесс проверяют spec:check и sdd:gate', () => {
    expect(existsSync(resolve(ROOT, 'packages', 'sdd-kit', 'gatekeeper'))).toBe(false);
    expect(existsSync(join(WORKFLOWS_DIR, 'gatekeeper.yml'))).toBe(false);

    const scripts = packageScripts();
    expect(scripts['spec:check']).toContain('spec-check.mjs');
    expect(scripts['sdd:gate']).toContain('sdd-gate.mjs');

    const ci = readWorkflow('ci.yml');
    expect(ci).toContain('npm run spec:check');
    expect(ci).toContain('npm run verify');
  });

  it('AC-2: ни один workflow не требует .verify_success и не запрещает открытые задачи', () => {
    for (const [name, content] of Object.entries(allWorkflows())) {
      expect(content, name).not.toContain('.verify_success');
      expect(content, name).not.toContain('check-tasks.sh');
      expect(content, name).not.toContain('check-verify.sh');
      expect(content, name).not.toContain('check-spec.sh');
      expect(content, name).not.toContain('Open tasks found');
    }
  });

  it('AC-3: npm run verify запускается в ci.yml', () => {
    expect(readWorkflow('ci.yml')).toContain('npm run verify');
  });

  it('AC-4: preview-деплой описан только в ci.yml, cloudflare-pages.yml удалён', () => {
    expect(existsSync(join(WORKFLOWS_DIR, 'cloudflare-pages.yml'))).toBe(false);

    const withPreview = Object.entries(allWorkflows())
      .filter(([, content]) => content.includes('deploy-preview'))
      .map(([name]) => name);
    expect(withPreview).toEqual(['ci.yml']);

    const ci = readWorkflow('ci.yml');
    expect(ci).toContain('pull_request');
    expect(ci).toContain('deploy-preview');
    expect(ci).toContain('wrangler pages deploy');
  });

  it('AC-5: verify-with-cloudflare.mjs удалён, ссылок на него нет', () => {
    expect(
      existsSync(resolve(ROOT, 'packages', 'sdd-kit', 'src', 'verify-with-cloudflare.mjs')),
    ).toBe(false);

    expect(filesMentioning('verify-with-cloudflare')).toEqual([]);
  });

  it('AC-6: все workflow используют Node 26.15.0 и actions/checkout, setup-node v7', () => {
    expect(readFileSync(resolve(ROOT, '.nvmrc'), 'utf8').trim()).toBe('26.15.0');

    const workflows = allWorkflows();
    expect(Object.keys(workflows).length).toBeGreaterThan(0);
    for (const [name, content] of Object.entries(workflows)) {
      expect(content, name).toContain("NODE_VERSION: '26.15.0'");

      const checkout = [...content.matchAll(/actions\/checkout@(\S+)/g)].map((match) => match[1]);
      expect(checkout.length, name).toBeGreaterThan(0);
      expect(new Set(checkout), name).toEqual(new Set(['v7']));

      const setup = [...content.matchAll(/actions\/setup-node@(\S+)/g)].map((match) => match[1]);
      expect(setup.length, name).toBeGreaterThan(0);
      expect(new Set(setup), name).toEqual(new Set(['v7']));
    }
  });

  it('AC-7: тесты gatekeeper удалены, baseline пересобран без них', () => {
    expect(
      existsSync(resolve(ROOT, 'packages', 'sdd-kit', 'tests', '10-gatekeeping-automation')),
    ).toBe(false);

    const baseline = JSON.parse(
      readFileSync(resolve(ROOT, 'packages', 'sdd-kit', 'test-count-baseline.json'), 'utf8'),
    ) as Record<string, number>;

    for (const file of Object.keys(baseline)) {
      expect(file).not.toContain('10-gatekeeping-automation');
      expect(existsSync(resolve(ROOT, file)), file).toBe(true);
    }
  });

  it('AC-8: спека 10 архивирована и фиксирует судьбу своих AC', () => {
    const spec = readFileSync(
      resolve(ROOT, 'specs', '10-gatekeeping-automation', 'spec.md'),
      'utf8',
    );

    expect(spec).toMatch(/^status:\s*archived\s*$/m);
    expect(spec).toContain('## Судьба AC');
    expect(spec).toContain('spec:check');
    expect(spec).toContain('sdd:gate');
    expect(spec).toMatch(/снят/i);
  });
});
