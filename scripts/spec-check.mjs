#!/usr/bin/env node
/**
 * Validates the specs/ folder so that no feature reaches a pull request
 * without an approved specification behind it.
 *
 * Usage:
 *   node scripts/spec-check.mjs
 *   SPEC_REF="Implements specs/001-task-board" node scripts/spec-check.mjs
 */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const SPECS_DIR = join(ROOT, 'specs');
const TEMPLATE_DIR = '000-template';

const REQUIRED_FILES = ['spec.md', 'plan.md', 'tasks.md'];
const REQUIRED_SECTIONS = ['## Зачем', '## Критерии приёмки', '## Вне области'];
const VALID_STATUSES = new Set(['draft', 'review', 'approved', 'implemented', 'archived']);
const SPEC_DIR_PATTERN = /^\d{3}-[a-z0-9][a-z0-9-]*$/;
const TASK_LINE_PATTERN = /^\s*-\s\[[ xX]\]\s+\S/m;
const CHECKED_TASK_PATTERN = /^\s*-\s\[[xX]\]/m;
const STATUS_PATTERN = /^status:\s*([a-z-]+)\s*$/m;
const REFERENCE_PATTERN = /(?:specs\/|SPEC-)(\d{3})/g;

const errors = [];
const warnings = [];

function fail(scope, message) {
  errors.push(`${scope}: ${message}`);
}

function warn(scope, message) {
  warnings.push(`${scope}: ${message}`);
}

async function readText(path) {
  return readFile(path, 'utf8');
}

async function validateSpec(dirName) {
  const dir = join(SPECS_DIR, dirName);
  const scope = `specs/${dirName}`;

  for (const file of REQUIRED_FILES) {
    if (!existsSync(join(dir, file))) {
      fail(scope, `нет обязательного файла ${file}`);
    }
  }

  const specPath = join(dir, 'spec.md');
  if (!existsSync(specPath)) {
    return;
  }

  const spec = await readText(specPath);
  const status = STATUS_PATTERN.exec(spec)?.[1];

  if (!status) {
    fail(scope, 'в spec.md нет поля "status: draft|review|approved|implemented|archived"');
  } else if (!VALID_STATUSES.has(status)) {
    fail(scope, `недопустимый status "${status}"`);
  } else if (status === 'draft' || status === 'review') {
    warn(scope, `спека со статусом "${status}" — код по ней ещё не должен быть в main`);
  }

  for (const section of REQUIRED_SECTIONS) {
    if (!spec.includes(section)) {
      fail(scope, `в spec.md нет раздела "${section}"`);
    }
  }

  const tasksPath = join(dir, 'tasks.md');
  if (!existsSync(tasksPath)) {
    return;
  }

  const tasks = await readText(tasksPath);
  if (!TASK_LINE_PATTERN.test(tasks)) {
    fail(scope, 'в tasks.md нет ни одной задачи вида "- [ ] …"');
  }

  if (status === 'implemented' && !CHECKED_TASK_PATTERN.test(tasks)) {
    fail(scope, 'status "implemented", но в tasks.md нет отмеченных выполненных задач');
  }
}

async function validateReferences() {
  const raw = process.env['SPEC_REF'] ?? '';
  const refs = [...raw.matchAll(REFERENCE_PATTERN)].map((match) => match[1]);

  if (refs.length === 0) {
    if (process.env['CI'] === 'true' && process.env['SPEC_REQUIRED'] === 'true') {
      fail(
        'pull request',
        'в описании PR нет ссылки на спеку (ожидается "specs/001-…" или "SPEC-001")',
      );
    }
    return;
  }

  for (const id of new Set(refs)) {
    const matches = await readdir(SPECS_DIR).catch(() => []);
    const dirName = matches.find((name) => name.startsWith(`${id}-`));
    if (!dirName) {
      fail('pull request', `ссылка на ${id}, но каталога specs/${id}-* не найдено`);
    }
  }
}

async function main() {
  if (!existsSync(SPECS_DIR)) {
    fail('specs', 'каталог specs/ не найден');
    report();
    return;
  }

  const entries = await readdir(SPECS_DIR, { withFileTypes: true });
  const specDirs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => SPEC_DIR_PATTERN.test(name));

  if (specDirs.length === 0) {
    fail('specs', 'нет ни одной спеки в формате specs/NNN-имя/');
    report();
    return;
  }

  for (const dirName of specDirs) {
    if (dirName === TEMPLATE_DIR) {
      continue;
    }
    await validateSpec(dirName);
  }

  await validateReferences();
  report();
}

function report() {
  for (const line of warnings) {
    console.warn(`⚠  ${line}`);
  }

  if (errors.length > 0) {
    for (const line of errors) {
      console.error(`✖  ${line}`);
    }
    console.error(`\nspec-check: ошибок ${errors.length}, предупреждений ${warnings.length}`);
    process.exit(1);
  }

  console.log(`✓ spec-check: спеки в порядке (предупреждений: ${warnings.length})`);
}

await main();
