// spec: 15-tdd-lifecycle-guard
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const AGENTS_DIR = resolve(process.cwd(), '.opencode', 'agents');

function readAgent(name: string): string {
  return readFileSync(join(AGENTS_DIR, `${name}.md`), 'utf8');
}

describe('001 — TDD Lifecycle Guard Permissions', () => {
  it('AC-2: sdd-impl is prohibited from editing test files', () => {
    const content = readAgent('sdd-impl');

    // Права описаны в frontmatter агента (единый источник для OpenCode),
    // а не прозой в AGENTS.md.
    expect(content).toMatch(
      /resource:\s*'apps\/web\/src\/\*\*\/\*\.spec\.ts'\s*\n\s*effect:\s*deny/,
    );
    expect(content).toMatch(
      /resource:\s*'apps\/web\/src\/\*\*\/\*\.test\.ts'\s*\n\s*effect:\s*deny/,
    );
    expect(content).toMatch(/resource:\s*'e2e\/\*\*'\s*\n\s*effect:\s*deny/);
  });

  it('AC-3: sdd-test is prohibited from editing source code files', () => {
    const content = readAgent('sdd-test');
    // Правило вынесено в единый модуль docs/rules/file-ops.md (спека 27, AC-5).
    const fileOps = readFileSync(resolve(process.cwd(), 'docs/rules/file-ops.md'), 'utf8');

    expect(fileOps).toMatch(/Запрещено редактирование файлов в директории `apps\/web\/src\/\*\*`/);
    // Разрешены только тестовые пути: `apps/web/src/**` целиком не входит в allow.
    expect(content).not.toMatch(/resource:\s*'apps\/web\/src\/\*\*'\s*\n\s*effect:\s*allow/);
  });
});
