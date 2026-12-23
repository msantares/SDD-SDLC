#!/usr/bin/env node
/**
 * Generates specs/README.md — the index of all specs.
 *
 * Usage:
 *   node packages/sdd-kit/src/generate-index.mjs
 *   node packages/sdd-kit/src/generate-index.mjs --root <dir>
 */
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isValidSpecDirName, parseRoot, specDirNumber } from './spec-parse.mjs';

function frontMatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (match === null) {
    return {};
  }
  const values = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z-]+):\s*(.*)$/.exec(line);
    if (kv !== null) {
      values[kv[1]] = kv[2].trim();
    }
  }
  return values;
}

function table(specs) {
  const rows = ['| Спека | Статус | Название |', '| --- | --- | --- |'];
  for (const spec of specs) {
    rows.push(`| [${spec.dirName}](${spec.dirName}/spec.md) | ${spec.status} | ${spec.title} |`);
  }
  return rows.join('\n');
}

export async function main(root) {
  const specsDir = join(root, 'specs');
  if (!existsSync(specsDir)) {
    console.error('✖  каталог specs/ не найден');
    process.exit(1);
  }

  const entries = await readdir(specsDir, { withFileTypes: true });
  const specs = [];
  const invalid = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    if (!isValidSpecDirName(entry.name)) {
      invalid.push(entry.name);
      continue;
    }
    const specPath = join(specsDir, entry.name, 'spec.md');
    const text = existsSync(specPath) ? await readFile(specPath, 'utf8') : '';
    const fm = frontMatter(text);
    specs.push({
      dirName: entry.name,
      title: fm.title ?? '',
      status: fm.status ?? 'unknown',
    });
  }

  // Числовая сортировка по номеру: лексикографическая даёт неверный порядок
  // при разной длине номера (1, 10, 1000, 2) — спека 021, AC-15.
  specs.sort((a, b) => specDirNumber(a.dirName) - specDirNumber(b.dirName));

  const active = specs.filter((spec) => spec.status !== 'archived');
  const archived = specs.filter((spec) => spec.status === 'archived');

  const lines = [
    '# Индекс спецификаций',
    '',
    '> Файл генерируется `npm run specs:index`. Не редактируй вручную.',
    '',
    `Активных: ${active.length}, архивных: ${archived.length}.`,
    '',
  ];
  if (active.length > 0) {
    lines.push('## Активные', '', table(active), '');
  }
  if (archived.length > 0) {
    lines.push('## Архив', '', table(archived), '');
  }

  await writeFile(join(specsDir, 'README.md'), `${lines.join('\n')}\n`, 'utf8');
  console.log(`✓ specs-index: спек ${specs.length} → specs/README.md`);

  // Каталог в specs/ не по формату — ошибка, а не тихий пропуск (AC-9).
  if (invalid.length > 0) {
    for (const name of invalid) {
      console.error(
        `✖  specs/${name} не соответствует формату specs/<номер>-имя/ (номер — натуральное число без ведущих нулей)`,
      );
    }
    process.exit(1);
  }
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  await main(parseRoot(process.argv.slice(2)));
}
