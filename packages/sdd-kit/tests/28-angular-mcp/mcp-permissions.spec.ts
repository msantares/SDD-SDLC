// spec: 28-angular-mcp
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// @ts-expect-error — .mjs модуль без декларации типов
import { parsePermissions } from '../../src/sdd-gate.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

function read(relPath: string): string {
  return readFileSync(resolve(REPO_ROOT, relPath), 'utf8');
}

/** Удаляет комментарии `//` и `/* *\/` вне строковых литералов. */
function stripComments(text: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? '';
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') {
        i++;
      }
      if (i < text.length) {
        out += '\n';
      }
      continue;
    }
    if (ch === '/' && text[i + 1] === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        i++;
      }
      i++;
      continue;
    }
    out += ch;
  }
  return out;
}

/** Убирает висячие запятые перед `}` и `]`. */
function stripTrailingCommas(text: string): string {
  return text.replace(/,\s*([}\]])/g, '$1');
}

interface PermissionRule {
  action: string;
  resource: string;
  effect: string;
}

function globalPermissions(): PermissionRule[] {
  const config = JSON.parse(stripTrailingCommas(stripComments(read('opencode.jsonc')))) as {
    permissions?: PermissionRule[];
  };
  return config.permissions ?? [];
}

const READ_TOOLS = [
  'angular_search_documentation',
  'angular_get_best_practices',
  'angular_list_projects',
];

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

describe('AC-2: правила angular_* в opencode.jsonc', () => {
  it('AC-2: есть глобальный deny на angular_*', () => {
    const rules = globalPermissions();
    const deny = rules.find(
      (rule) => rule.action === 'angular_*' && rule.resource === '*' && rule.effect === 'deny',
    );

    expect(deny, 'нет правила angular_* → deny').toBeDefined();
  });

  it('AC-2: allow есть только на три инструмента чтения', () => {
    const allows = globalPermissions().filter(
      (rule) => rule.action.startsWith('angular_') && rule.effect === 'allow',
    );

    expect(allows.map((rule) => rule.action).sort()).toEqual([...READ_TOOLS].sort());
  });

  it('AC-2: deny стоит раньше allow (последнее совпадение побеждает)', () => {
    const rules = globalPermissions();
    const denyIndex = rules.findIndex(
      (rule) => rule.action === 'angular_*' && rule.resource === '*' && rule.effect === 'deny',
    );
    const allowIndex = rules.findIndex(
      (rule) => rule.action === 'angular_search_documentation' && rule.effect === 'allow',
    );

    expect(denyIndex).toBeGreaterThanOrEqual(0);
    expect(allowIndex).toBeGreaterThan(denyIndex);
  });

  it('AC-2: во frontmatter агентов нет allow на angular_*', () => {
    for (const name of agentNames()) {
      const angularAllows = agentRules(name).filter(
        (rule) => rule.action.startsWith('angular_') && rule.effect === 'allow',
      );

      expect(angularAllows, `${name}: есть allow на angular_*`).toEqual([]);
    }
  });
});
