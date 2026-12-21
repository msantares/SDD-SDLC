// spec: 004-agent-model
import { test, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const CODEOWNERS_PATH = resolve(process.cwd(), '.github', 'CODEOWNERS');

test('AC-7: CODEOWNERS has rules for packages/sdd-kit, .opencode, AGENTS.md, package.json', () => {
  expect(existsSync(CODEOWNERS_PATH)).toBe(true);
  const content = readFileSync(CODEOWNERS_PATH, 'utf8');

  expect(content).toContain('packages/sdd-kit/');
  expect(content).toContain('.opencode/');
  expect(content).toContain('AGENTS.md');
  expect(content).toContain('package.json');
  // Обязательность ревью — branch protection rules платформы, в файле
  // CODEOWNERS она не выражается (см. AC-7 в specs/004-agent-model/spec.md).
});
