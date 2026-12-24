#!/usr/bin/env node
/**
 * Validates the specs/ folder so that no feature reaches a pull request
 * without an approved specification behind it.
 *
 * Usage:
 *   node packages/sdd-kit/src/spec-check.mjs
 *   node packages/sdd-kit/src/spec-check.mjs --root <dir>
 *   SPEC_REF="Implements specs/1-task-board" node packages/sdd-kit/src/spec-check.mjs
 */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  REFERENCE_PATTERN,
  extractSpecIdFromDirName,
  isValidSpecDirName,
  parseFrontMatter,
  parseRoot,
} from './spec-parse.mjs';

const REQUIRED_FILES = ['spec.md', 'plan.md', 'tasks.md'];
const REQUIRED_SECTIONS = ['## Зачем', '## Критерии приёмки', '## Вне области'];
const REQUIRED_FIELDS = ['id', 'title', 'status', 'owner', 'created'];
const VALID_STATUSES = new Set(['draft', 'review', 'approved', 'implemented', 'archived']);
const TASK_LINE_PATTERN = /^\s*-\s\[[ xX]\]\s+\S/m;
const CHECKED_TASK_PATTERN = /^\s*-\s\[[xX]\]/m;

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

function checkHeading(scope, spec, dirName) {
  const heading = /^#\s+(.+)$/m.exec(spec)?.[1]?.trim();
  const number = extractSpecIdFromDirName(dirName);
  if (heading === undefined) {
    fail(scope, 'нет заголовка "# <номер> — Название"');
    return;
  }
  const match = /^(\d+)(?:\s|—|$)/.exec(heading);
  if (match === null) {
    fail(scope, `заголовок "${heading}" не начинается с номера спеки`);
    return;
  }
  if (match[1] !== number) {
    fail(scope, `заголовок "${heading}" не совпадает с номером каталога "${number}"`);
  }
}

export async function validateSpec(specsDir, dirName) {
  const dir = join(specsDir, dirName);
  const scope = `specs/${dirName}`;
  const specScope = `${scope}/spec.md`;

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
  const frontMatter = parseFrontMatter(spec);
  const status = frontMatter?.status;

  if (frontMatter === null) {
    fail(specScope, 'нет frontmatter: файл должен начинаться со строки "---"');
  } else {
    for (const field of REQUIRED_FIELDS) {
      if (!frontMatter[field]) {
        fail(specScope, `нет обязательного поля "${field}" во frontmatter`);
      }
    }
    if (status && !VALID_STATUSES.has(status)) {
      fail(specScope, `недопустимый status "${status}"`);
    } else if (status === 'draft' || status === 'review') {
      warn(specScope, `спека со статусом "${status}" — код по ней ещё не должен быть в main`);
    }
    if (frontMatter.id !== undefined && frontMatter.id !== dirName) {
      fail(specScope, `id "${frontMatter.id}" не совпадает с именем каталога "${dirName}"`);
    }
    checkHeading(specScope, spec, dirName);
  }

  for (const section of REQUIRED_SECTIONS) {
    if (!spec.includes(section)) {
      fail(specScope, `в spec.md нет раздела "${section}"`);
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

  for (const file of ['plan.md', 'tasks.md']) {
    const filePath = join(dir, file);
    if (!existsSync(filePath)) {
      continue;
    }
    const fileFrontMatter = parseFrontMatter(await readText(filePath));
    if (fileFrontMatter?.id !== undefined && fileFrontMatter.id !== dirName) {
      fail(
        scope,
        `${file}: id "${fileFrontMatter.id}" не совпадает с именем каталога "${dirName}"`,
      );
    }
  }
}

export async function validateReferences(specsDir) {
  const raw = process.env['SPEC_REF'] ?? '';
  const refs = [...raw.matchAll(REFERENCE_PATTERN)].map((match) => match[1]);

  if (refs.length === 0) {
    if (process.env['CI'] === 'true' && process.env['SPEC_REQUIRED'] === 'true') {
      fail(
        'pull request',
        'в описании PR нет ссылки на спеку (ожидается "specs/1-…" или "SPEC-1")',
      );
    }
    return;
  }

  const names = await readdir(specsDir).catch(() => []);
  for (const id of new Set(refs)) {
    const dirName = names.find((name) => name.startsWith(`${id}-`));
    if (!dirName) {
      fail('pull request', `ссылка на ${id}, но каталога specs/${id}-* не найдено`);
    }
  }
}

export async function main(root) {
  const specsDir = join(root, 'specs');
  if (!existsSync(specsDir)) {
    fail('specs', 'каталог specs/ не найден');
    report();
    return;
  }

  const entries = await readdir(specsDir, { withFileTypes: true });
  const specDirs = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    if (!isValidSpecDirName(entry.name)) {
      // Каталог в specs/ не по формату — ошибка, а не тихий пропуск (AC-9).
      fail(
        'specs',
        `каталог ${entry.name} не соответствует формату specs/<номер>-имя/ (номер — натуральное число без ведущих нулей)`,
      );
      continue;
    }
    specDirs.push(entry.name);
  }

  if (specDirs.length === 0) {
    fail('specs', 'нет ни одной спеки в формате specs/<номер>-имя/');
    report();
    return;
  }

  for (const dirName of specDirs) {
    await validateSpec(specsDir, dirName);
  }

  await validateReferences(specsDir);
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

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  await main(parseRoot(process.argv.slice(2)));
}
