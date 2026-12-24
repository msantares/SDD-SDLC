/**
 * Чистые проверки безопасности плагина `.opencode/plugins/dev-tools.ts`.
 *
 * Модуль намеренно не зависит от рантайма OpenCode: единственный импорт —
 * `node:path`, поэтому правила безопасности можно проверять мета-тестами
 * (`npm run test:sdd`), не поднимая плагин. Правила — в `docs/rules/dev_tools.md`.
 */

import { resolve, sep } from 'node:path';

export const MAX_OUTPUT = 40_000;

/** Максимальная длина одного аргумента-пути. */
export const MAX_ARG_LENGTH = 500;

// Reject anything that could smuggle a second command or a shell metacharacter.
export const SHELL_METACHARS = /[;&|`$<>{}\n\r]/;

// Options that write files, run external programs or block on an editor.
export const GIT_FORBIDDEN_ARGS = [
  /^--output(=|$)/,
  /^--ext-diff$/,
  /^--no-index$/,
  /^--textconv$/,
  /^--filters$/,
  /^--exec(=|$)/,
  /^--edit-description$/,
  /^--open-files-in-pager/,
  /^-O/,
  /^--paginate$/,
];

/**
 * Резжет вывод на первые 40% и последние 55% лимита, вставляя маркер с числом
 * пропущенных символов.
 */
export function truncate(text, limit = MAX_OUTPUT) {
  if (text.length <= limit) return text;
  const headLen = Math.floor(limit * 0.4);
  const tailLen = Math.floor(limit * 0.55);
  const head = text.slice(0, headLen);
  const tail = text.slice(text.length - tailLen);
  const skipped = text.length - head.length - tail.length;
  return `${head}\n... [truncated ${skipped} chars] ...\n${tail}`;
}

/** true только для непустого аргумента без метасимволов и без ведущего дефиса. */
export function isSafeArg(arg) {
  if (arg.length === 0 || arg.length > MAX_ARG_LENGTH) return false;
  if (SHELL_METACHARS.test(arg)) return false;
  if (arg.startsWith('-')) return false; // no options here, only paths / globs
  return true;
}

/**
 * Разрешает путь от корня проекта: возвращает абсолютный нормализованный путь
 * внутри `root` или null, если путь уходит наружу.
 */
export function resolveInsideProject(root, rel) {
  const abs = resolve(root, rel);
  const norm = abs.endsWith(sep) ? abs.slice(0, -1) : abs;
  if (norm === root || norm.startsWith(root + sep)) return norm;
  return null;
}

/** Приводит вход инструмента к массиву строк; не-массив даёт пустой список. */
export function asStringArray(value) {
  return Array.isArray(value) ? value.map(String) : [];
}
