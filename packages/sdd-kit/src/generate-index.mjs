#!/usr/bin/env node
/**
 * Generates specs/README.md — the index of all specs.
 *
 * Usage:
 *   node packages/sdd-kit/src/generate-index.mjs
 */
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', '..', '..');
const SPECS_DIR = join(ROOT, 'specs');
const SPEC_DIR_PATTERN = /^\d{3}-[a-z0-9][a-z0-9-]*$/;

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

async function main() {
  if (!existsSync(SPECS_DIR)) {
    console.error('✖  каталог specs/ не найден');
    process.exit(1);
  }

  const entries = await readdir(SPECS_DIR, { withFileTypes: true });
  const specs = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !SPEC_DIR_PATTERN.test(entry.name)) {
      continue;
    }
    const specPath = join(SPECS_DIR, entry.name, 'spec.md');
    const text = existsSync(specPath) ? await readFile(specPath, 'utf8') : '';
    const fm = frontMatter(text);
    specs.push({
      dirName: entry.name,
      title: fm.title ?? '',
      status: fm.status ?? 'unknown',
    });
  }
  specs.sort((a, b) => a.dirName.localeCompare(b.dirName));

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

  await writeFile(join(SPECS_DIR, 'README.md'), `${lines.join('\n')}\n`, 'utf8');
  console.log(`✓ specs-index: спек ${specs.length} → specs/README.md`);
}

await main();
