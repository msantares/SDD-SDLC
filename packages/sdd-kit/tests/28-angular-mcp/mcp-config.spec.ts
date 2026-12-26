// spec: 28-angular-mcp
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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

function readJsonc(relPath: string): Record<string, unknown> {
  return JSON.parse(stripTrailingCommas(stripComments(read(relPath)))) as Record<string, unknown>;
}

interface ServerConfig {
  type?: string;
  command?: string[];
  disabled?: boolean;
}

function angularServer(): ServerConfig {
  const config = readJsonc('opencode.jsonc');
  const mcp = config['mcp'] as { servers?: Record<string, ServerConfig> } | undefined;
  return mcp?.servers?.['angular'] ?? {};
}

describe('AC-1: сервер angular в opencode.jsonc', () => {
  it('AC-1: mcp.servers.angular задан с type local', () => {
    const server = angularServer();

    expect(server.type, 'нет mcp.servers.angular.type').toBe('local');
  });

  it('AC-1: команда сервера — npx @angular/cli mcp --read-only', () => {
    const command = angularServer().command ?? [];

    expect(command[0], 'первый элемент command — npx').toBe('npx');
    expect(command.join(' ')).toContain('@angular/cli');
    expect(command.join(' ')).toContain('mcp');
    expect(command.join(' '), 'сервер должен запускаться с --read-only').toContain('--read-only');
  });

  it('AC-1: сервер не отключён', () => {
    expect(angularServer().disabled ?? false).toBe(false);
  });

  it('AC-1: существующие ключи opencode.jsonc сохранены', () => {
    const config = readJsonc('opencode.jsonc');

    for (const key of ['model', 'default_agent', 'permissions', 'providers', 'instructions']) {
      expect(config, `нет ключа ${key}`).toHaveProperty(key);
    }
  });
});

describe('AC-5: мета-тесты покрывают AC-1…AC-4', () => {
  it('AC-5: в тестах 28-angular-mcp упомянуты все AC-1…AC-4', () => {
    const dir = resolve(REPO_ROOT, 'packages', 'sdd-kit', 'tests', '28-angular-mcp');
    const files = readdirSync(dir).filter((name) => name.endsWith('.spec.ts'));
    const text = files.map((name) => readFileSync(join(dir, name), 'utf8')).join('\n');

    for (const ac of ['AC-1', 'AC-2', 'AC-3', 'AC-4']) {
      expect(text, `нет упоминания ${ac} в тестах 28-angular-mcp`).toContain(ac);
    }
  });
});
