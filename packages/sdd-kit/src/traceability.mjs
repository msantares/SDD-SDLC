#!/usr/bin/env node
/**
 * Generates reports/traceability.md — the AC ↔ test matrix.
 *
 * Usage:
 *   node packages/sdd-kit/src/traceability.mjs
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { collectTestFiles } from './count-tests.mjs';

const ROOT = resolve(import.meta.dirname, '..', '..', '..');
const SPECS_DIR = join(ROOT, 'specs');
const REPORTS_DIR = join(ROOT, 'reports');
const SPEC_DIR_PATTERN = /^\d{3}-[a-z0-9][a-z0-9-]*$/;

const AC_SECTION_PATTERN = /^#{2,3}\s*Критерии приёмки\b/;
const HEADING_PATTERN = /^#{1,6}\s/;
const AC_ID_PATTERN = /\bAC-(\d+)\b/g;
const SPEC_DECLARATION_PATTERN = /^[ \t]*\/\/[ \t]*spec:[ \t]*(.+)$/gm;
const SPEC_ID_PATTERN = /\b(\d{3})\b/;
const TEST_TITLE_PATTERN =
  /(?:\bit|\btest|\bdescribe)(?:\.[A-Za-z]+)*\s*(?:\([^)]*\)\s*)?\(\s*(?:`([^`]*)`|'([^']*)'|"([^"]*)")/g;

function acceptanceSection(specText) {
  const lines = specText.split(/\r?\n/);
  const start = lines.findIndex((line) => AC_SECTION_PATTERN.test(line));
  if (start === -1) {
    return specText;
  }
  const collected = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (HEADING_PATTERN.test(lines[i])) {
      break;
    }
    collected.push(lines[i]);
  }
  return collected.join('\n');
}

function extractAcIds(specText) {
  const ids = new Set();
  for (const match of acceptanceSection(specText).matchAll(AC_ID_PATTERN)) {
    ids.add(match[1]);
  }
  return [...ids].sort((a, b) => Number(a) - Number(b));
}

function extractSpecDeclarations(text) {
  const ids = [];
  const head = text.split(/\r?\n/).slice(0, 20).join('\n');
  for (const match of head.matchAll(SPEC_DECLARATION_PATTERN)) {
    for (const part of match[1].split(',')) {
      const id = SPEC_ID_PATTERN.exec(part);
      if (id !== null && !ids.includes(id[1])) {
        ids.push(id[1]);
      }
    }
  }
  return ids;
}

function extractTestTitles(text) {
  const titles = [];
  for (const match of text.matchAll(TEST_TITLE_PATTERN)) {
    titles.push(match[1] ?? match[2] ?? match[3] ?? '');
  }
  return titles;
}

async function main() {
  if (!existsSync(SPECS_DIR)) {
    console.error('✖  каталог specs/ не найден');
    process.exit(1);
  }

  const specs = [];
  const entries = await readdir(SPECS_DIR, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || !SPEC_DIR_PATTERN.test(entry.name)) {
      continue;
    }
    const specPath = join(SPECS_DIR, entry.name, 'spec.md');
    if (!existsSync(specPath)) {
      continue;
    }
    const id = entry.name.slice(0, 3);
    const acIds = extractAcIds(await readFile(specPath, 'utf8'));
    specs.push({ dirName: entry.name, id, acIds, tests: new Map() });
  }

  for (const file of await collectTestFiles(ROOT)) {
    const rel = relative(ROOT, file).replaceAll('\\', '/');
    const text = await readFile(file, 'utf8');
    const declared = extractSpecDeclarations(text);
    if (declared.length !== 1) {
      continue;
    }
    const spec = specs.find((candidate) => candidate.id === declared[0]);
    if (spec === undefined) {
      continue;
    }
    const titles = extractTestTitles(text);
    for (const title of titles) {
      for (const match of title.matchAll(AC_ID_PATTERN)) {
        const ac = `AC-${match[1]}`;
        if (!spec.acIds.includes(match[1])) {
          continue;
        }
        const list = spec.tests.get(ac) ?? [];
        if (!list.includes(rel)) {
          list.push(rel);
        }
        spec.tests.set(ac, list);
      }
    }
  }

  const lines = [
    '# Матрица трассируемости AC ↔ тесты',
    '',
    '> Файл генерируется `npm run traceability`. Не редактируй вручную.',
    '',
  ];
  for (const spec of specs) {
    lines.push(`## ${spec.dirName}`, '');
    if (spec.acIds.length === 0) {
      lines.push('Критерии приёмки не найдены.', '');
      continue;
    }
    lines.push('| Критерий | Тесты |', '| --- | --- |');
    for (const ac of spec.acIds) {
      const tests = spec.tests.get(`AC-${ac}`) ?? [];
      lines.push(`| ${ac} | ${tests.length > 0 ? tests.map((t) => `\`${t}\``).join(', ') : '—'} |`);
    }
    lines.push('');
  }

  await mkdir(REPORTS_DIR, { recursive: true });
  await writeFile(join(REPORTS_DIR, 'traceability.md'), `${lines.join('\n')}\n`, 'utf8');
  console.log(`✓ traceability: спек ${specs.length} → reports/traceability.md`);
}

await main();
