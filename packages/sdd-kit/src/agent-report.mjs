/**
 * Разбор и валидация машинного отчёта субагента (спека 27, AC-3, AC-9, AC-11).
 *
 * Отчёт заканчивается fenced-блоком ` ```report ` с JSON-объектом:
 * `agent`, `spec`, `task`, `status`, `files`, `readModules`, `checks`,
 * `assumptions`, `risks`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPORT_BLOCK_PATTERN = /```report\s*\r?\n([\s\S]*?)```/g;
const VALID_STATUSES = new Set(['done', 'blocked', 'failed']);
const REQUIRED_FIELDS = [
  'agent',
  'spec',
  'task',
  'status',
  'files',
  'readModules',
  'checks',
  'assumptions',
  'risks',
];
const BACKTICK = String.fromCharCode(96);

/**
 * Имена скриптов `package.json` из корня `root` (AC-9).
 * @param {string} [root]
 * @returns {string[]}
 */
export function knownScripts(root = process.cwd()) {
  const file = resolve(root, 'package.json');
  if (!existsSync(file)) {
    return [];
  }
  try {
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    const scripts = pkg !== null && typeof pkg === 'object' ? pkg.scripts : null;
    return scripts !== null && typeof scripts === 'object' ? Object.keys(scripts) : [];
  } catch {
    return [];
  }
}

/**
 * Модули `docs/rules/*.md`, перечисленные в Knowledge Map для `agent`
 * (обязательные и справочные). `null` — агента нет в Knowledge Map (AC-11).
 * @param {string} root
 * @param {string} agent
 * @returns {Set<string> | null}
 */
function knownModules(root, agent) {
  const file = resolve(root, 'AGENTS.md');
  if (!existsSync(file)) {
    return null;
  }
  const line = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .find((candidate) => candidate.startsWith(`| ${BACKTICK}${agent}${BACKTICK}`));
  if (line === undefined) {
    return null;
  }
  const columns = line.split('|').map((column) => column.trim());
  const names = [columns[2] ?? '', columns[3] ?? '']
    .join(',')
    .split(',')
    .map((cell) => cell.trim().replaceAll(BACKTICK, ''))
    .filter((name) => name.length > 0)
    .map((name) => `docs/rules/${name}.md`);
  return new Set(names);
}

/**
 * Извлекает последний fenced-блок ` ```report ` из текста отчёта.
 * @param {string} text
 * @returns {Record<string, unknown> | null}
 */
export function parseReport(text) {
  if (typeof text !== 'string') {
    return null;
  }
  const matches = [...text.matchAll(REPORT_BLOCK_PATTERN)];
  if (matches.length === 0) {
    return null;
  }
  const raw = matches[matches.length - 1][1].trim();
  try {
    const data = JSON.parse(raw);
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/**
 * Валидирует структуру отчёта. Возвращает список ошибок (пустой — валиден).
 * @param {unknown} data
 * @param {string} [root] корень проекта: `package.json` и `AGENTS.md` (AC-9, AC-11)
 * @returns {string[]}
 */
export function validateReport(data, root = process.cwd()) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return ['отчёт: ожидался JSON-объект'];
  }
  const report = /** @type {Record<string, unknown>} */ (data);
  const errors = [];

  for (const field of REQUIRED_FIELDS) {
    if (!(field in report)) {
      errors.push(`отчёт: нет обязательного поля ${field}`);
    }
  }

  if ('agent' in report && !isNonEmptyString(report['agent'])) {
    errors.push('отчёт: agent должен быть непустой строкой');
  }
  if ('spec' in report && !isNonEmptyString(report['spec'])) {
    errors.push('отчёт: spec должен быть непустой строкой');
  }
  if ('task' in report && (!Number.isInteger(report['task']) || Number(report['task']) < 1)) {
    errors.push('отчёт: task должен быть целым числом ≥ 1');
  }
  if ('status' in report && !VALID_STATUSES.has(String(report['status']))) {
    errors.push(`отчёт: недопустимый status "${String(report['status'])}"`);
  }
  if ('files' in report) {
    const files = report['files'];
    if (!isStringArray(files) || files.length === 0) {
      errors.push('отчёт: files должен быть непустым массивом строк');
    }
  }
  if ('readModules' in report) {
    const modules = report['readModules'];
    if (!isStringArray(modules) || modules.length === 0) {
      errors.push('отчёт: readModules должен быть непустым массивом строк');
    } else if (isNonEmptyString(report['agent'])) {
      const agent = String(report['agent']);
      const known = knownModules(root, agent);
      if (known === null) {
        errors.push(`отчёт: агент "${agent}" не найден в Knowledge Map`);
      } else {
        for (const module of modules) {
          if (!known.has(module)) {
            errors.push(
              `отчёт: readModules содержит ${module}, которого нет в Knowledge Map для ${agent}`,
            );
          }
        }
      }
    }
  }
  if ('checks' in report) {
    const checks = report['checks'];
    if (!Array.isArray(checks)) {
      errors.push('отчёт: checks должен быть массивом');
    } else {
      const scripts = knownScripts(root);
      for (const [index, check] of checks.entries()) {
        if (typeof check !== 'object' || check === null || Array.isArray(check)) {
          errors.push(`отчёт: checks[${index}] должен быть объектом`);
          continue;
        }
        const entry = /** @type {Record<string, unknown>} */ (check);
        if (!isNonEmptyString(entry['cmd'])) {
          errors.push(`отчёт: checks[${index}].cmd должен быть непустой строкой`);
        } else {
          const match = /^npm run\s+(\S+)/.exec(String(entry['cmd']).trim());
          if (match !== null && !scripts.includes(match[1])) {
            errors.push(
              `отчёт: checks[${index}].cmd "${String(entry['cmd'])}" — скрипт "${match[1]}" не найден в package.json`,
            );
          }
        }
        if (!Number.isInteger(entry['exitCode'])) {
          errors.push(`отчёт: checks[${index}].exitCode должен быть целым числом`);
        } else if (entry['exitCode'] !== 0 && !isNonEmptyString(entry['evidence'])) {
          errors.push(`отчёт: checks[${index}] с exitCode ${entry['exitCode']} требует evidence`);
        }
        if ('evidence' in entry && !isNonEmptyString(entry['evidence'])) {
          errors.push(`отчёт: checks[${index}].evidence должен быть непустой строкой`);
        }
      }
    }
  }
  for (const field of ['assumptions', 'risks']) {
    if (field in report && !isStringArray(report[field])) {
      errors.push(`отчёт: ${field} должен быть массивом строк`);
    }
  }

  return errors;
}
