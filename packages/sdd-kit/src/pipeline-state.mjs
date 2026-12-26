#!/usr/bin/env node
/**
 * Внешнее состояние конвейера: `reports/pipeline/<spec>-task-<N>.json` (спека 27, AC-4).
 *
 * Usage:
 *   node packages/sdd-kit/src/pipeline-state.mjs validate <файл> [--root <dir>]
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRoot } from './spec-parse.mjs';

const VALID_STEPS = new Set(['brief', 'test', 'impl', 'verify', 'review', 'done']);
const REQUIRED_FIELDS = ['spec', 'task', 'step', 'attempts', 'updatedAt'];

/**
 * Лимит кругов исправлений: при достижении — эскалация пользователю (AC-6).
 */
export const MAX_ATTEMPTS = 3;

function isIsoDate(value) {
  return typeof value === 'string' && value.trim().length > 0 && !Number.isNaN(Date.parse(value));
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Валидирует состояние конвейера. Возвращает список ошибок (пустой — валиден).
 * @param {unknown} data
 * @returns {string[]}
 */
export function validateState(data) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return ['состояние: ожидался JSON-объект'];
  }
  const state = /** @type {Record<string, unknown>} */ (data);
  const errors = [];

  for (const field of REQUIRED_FIELDS) {
    if (!(field in state)) {
      errors.push(`состояние: нет обязательного поля ${field}`);
    }
  }

  if ('spec' in state && !isNonEmptyString(state['spec'])) {
    errors.push('состояние: spec должен быть непустой строкой');
  }
  if ('task' in state && (!Number.isInteger(state['task']) || Number(state['task']) < 1)) {
    errors.push('состояние: task должен быть целым числом ≥ 1');
  }
  if ('step' in state && !VALID_STEPS.has(String(state['step']))) {
    errors.push(`состояние: недопустимый step "${String(state['step'])}"`);
  }
  if (
    'attempts' in state &&
    (!Number.isInteger(state['attempts']) || Number(state['attempts']) < 0)
  ) {
    errors.push('состояние: attempts должен быть целым числом ≥ 0');
  }
  if (
    'attempts' in state &&
    Number.isInteger(state['attempts']) &&
    Number(state['attempts']) >= MAX_ATTEMPTS
  ) {
    errors.push(`состояние: превышен лимит кругов (attempts >= ${MAX_ATTEMPTS})`);
  }
  if ('updatedAt' in state && !isIsoDate(state['updatedAt'])) {
    errors.push(
      `состояние: updatedAt должен быть датой ISO-8601, получено ${String(state['updatedAt'])}`,
    );
  }

  if ('history' in state) {
    const history = state['history'];
    if (!Array.isArray(history)) {
      errors.push('состояние: history должен быть массивом');
    } else {
      for (const [index, entry] of history.entries()) {
        if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
          errors.push(`состояние: history[${index}] должен быть объектом`);
          continue;
        }
        const item = /** @type {Record<string, unknown>} */ (entry);
        if (!isNonEmptyString(item['step'])) {
          errors.push(`состояние: history[${index}].step должен быть непустой строкой`);
        }
        if (!isNonEmptyString(item['agent'])) {
          errors.push(`состояние: history[${index}].agent должен быть непустой строкой`);
        }
        if (!isNonEmptyString(item['result'])) {
          errors.push(`состояние: history[${index}].result должен быть непустой строкой`);
        }
        if (!isIsoDate(item['at'])) {
          errors.push(`состояние: history[${index}].at должен быть датой ISO-8601`);
        }
      }
    }
  }

  return errors;
}

/**
 * Читает и разбирает файл состояния.
 * @param {string} file
 * @returns {Promise<Record<string, unknown>>}
 */
export async function readState(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

/**
 * Записывает файл состояния, создавая родительские каталоги.
 * @param {string} file
 * @param {Record<string, unknown>} state
 * @returns {Promise<void>}
 */
export async function writeState(file, state) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

async function main() {
  const argv = process.argv.slice(2);
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root') {
      i++;
      continue;
    }
    if (!argv[i].startsWith('--')) {
      positional.push(argv[i]);
    }
  }
  if (positional[0] !== 'validate') {
    console.error('✖ использование: pipeline-state.mjs validate ФАЙЛ [--root КАТАЛОГ]');
    process.exit(1);
  }
  const fileArg = positional[1];
  if (fileArg === undefined) {
    console.error('✖ validate требует путь к файлу состояния');
    process.exit(1);
  }
  const root = parseRoot(argv);
  const file = resolve(root, fileArg);
  if (!existsSync(file)) {
    console.error(`✖ файл состояния не найден: ${fileArg}`);
    process.exit(1);
  }
  let data;
  try {
    data = JSON.parse(await readFile(file, 'utf8'));
  } catch {
    console.error('✖ не удалось разобрать JSON состояния');
    process.exit(1);
  }
  const errors = validateState(data);
  if (errors.length > 0) {
    for (const line of errors) {
      console.error(`✖  ${line}`);
    }
    console.error(`\npipeline-state: ошибок ${errors.length}`);
    process.exit(1);
  }
  console.log(`✓ pipeline-state: ${fileArg} валиден`);
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  await main();
}
