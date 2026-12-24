// spec: 25-agent-prompt-single-source
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// @ts-expect-error — .mjs модуль без декларации типов
import { parsePermissions } from '../../src/sdd-gate.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

const VERIFY_CHAIN = [
  'spec:check',
  'sdd:gate',
  'lint',
  'test:ci',
  'test:sdd',
  'build',
  'format:check',
];

interface PermissionRule {
  action: string;
  resource: string;
  effect: string;
}

function read(relPath: string): string {
  return readFileSync(resolve(REPO_ROOT, relPath), 'utf8');
}

function agentNames(): string[] {
  return readdirSync(resolve(REPO_ROOT, '.opencode', 'agents'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => name.replace(/\.md$/, ''));
}

function frontmatter(text: string): string {
  if (!text.startsWith('---')) {
    return '';
  }
  const end = text.indexOf('\n---', 3);
  return end === -1 ? '' : text.slice(3, end);
}

function agentRules(name: string): PermissionRule[] {
  return parsePermissions(frontmatter(read(`.opencode/agents/${name}.md`))) as PermissionRule[];
}

/** Подраздел `### <agent>` из docs/rules/permissions.md (до следующего заголовка). */
function permissionsSection(agent: string): string {
  const text = read('docs/rules/permissions.md');
  const start = text.indexOf(`### ${agent}`);
  if (start === -1) {
    return '';
  }
  const rest = text.slice(start);
  const next = rest.slice(1).search(/\n#{2,3} /);
  return next === -1 ? rest : rest.slice(0, next + 1);
}

function backtickTokens(text: string): string[] {
  return [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
}

/** Есть ли строка, где все шаги цепочки verify идут в правильном порядке. */
function hasVerifyChainLine(text: string): boolean {
  return text.split(/\r?\n/).some((line) => {
    let from = 0;
    for (const step of VERIFY_CHAIN) {
      const index = line.indexOf(step, from);
      if (index === -1) {
        return false;
      }
      from = index + step.length;
    }
    return true;
  });
}

describe('AC-4: docs/rules/permissions.md синхронизирован с frontmatter агентов', () => {
  it('AC-4: каждое allow-правило edit/dev_tools упомянуто в подразделе своего агента', () => {
    for (const name of agentNames()) {
      const section = permissionsSection(name);
      const allows = agentRules(name).filter(
        (rule) =>
          rule.effect === 'allow' && (rule.action === 'edit' || rule.action === 'dev_tools'),
      );

      for (const rule of allows) {
        expect(section, `${name}: нет упоминания "${rule.resource}"`).toContain(rule.resource);
      }
    }
  });

  it('AC-4: документ не упоминает правил, которых нет во frontmatter агента', () => {
    for (const name of agentNames()) {
      const section = permissionsSection(name);
      if (section === '') {
        continue;
      }
      const known = agentRules(name).map((rule) => rule.resource);
      const unknown = backtickTokens(section).filter(
        (token) => !known.some((resource) => resource.includes(token)),
      );

      expect(unknown, `${name}: ${unknown.join(', ')}`).toEqual([]);
    }
  });
});

describe('AC-5: model агентов совпадает с opencode.jsonc', () => {
  it('AC-5: все шесть агентов используют модель из opencode.jsonc', () => {
    const config = read('opencode.jsonc');
    const match = /^\s*"model":\s*"([^"]+)"/m.exec(config);

    expect(match, 'в opencode.jsonc нет "model"').not.toBeNull();
    const expected = match?.[1] ?? '';
    const names = agentNames();
    expect(names.length).toBe(6);

    for (const name of names) {
      const value = /^model:\s*(.+?)\s*$/m.exec(frontmatter(read(`.opencode/agents/${name}.md`)));

      expect(value?.[1], name).toBe(expected);
    }
  });
});

describe('AC-6: цепочка verify включает format:check', () => {
  it('AC-6: scripts.verify содержит format:check последним шагом', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: { verify: string } };

    expect(pkg.scripts.verify).toBe(
      'npm run spec:check && npm run sdd:gate && npm run lint && npm run test:ci && npm run test:sdd && npm run build && npm run format:check',
    );
  });

  it('AC-6: workflow.md, SKILL.md и sdd-verify.md описывают одну и ту же цепочку', () => {
    for (const file of [
      'docs/rules/workflow.md',
      '.opencode/skills/sdd/SKILL.md',
      '.opencode/agents/sdd-verify.md',
    ]) {
      expect(hasVerifyChainLine(read(file)), file).toBe(true);
    }
  });

  it('AC-6: workflow.md не утверждает, что format:check не входит в verify', () => {
    const workflow = read('docs/rules/workflow.md');

    expect(workflow).not.toMatch(/не входят[^\n]*format:check/);
  });
});
