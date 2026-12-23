#!/usr/bin/env node
/**
 * Generates reports/traceability.md — the AC ↔ test matrix.
 *
 * Usage:
 *   node packages/sdd-kit/src/traceability.mjs
 *   node packages/sdd-kit/src/traceability.mjs --root <dir>
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectTestFiles } from './count-tests.mjs';
import {
  AC_ID_PATTERN,
  extractAcIds,
  extractSpecDeclarations,
  extractSpecIdFromDirName,
  extractTestTitles,
  isValidSpecDirName,
  parseRoot,
} from './spec-parse.mjs';

export async function main(root) {
  const specsDir = join(root, 'specs');
  if (!existsSync(specsDir)) {
    console.error('✖  каталог specs/ не найден');
    process.exit(1);
  }

  const specs = [];
  const invalid = [];
  const entries = await readdir(specsDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    if (!isValidSpecDirName(entry.name)) {
      invalid.push(entry.name);
      continue;
    }
    const specPath = join(specsDir, entry.name, 'spec.md');
    if (!existsSync(specPath)) {
      continue;
    }
    const acIds = extractAcIds(await readFile(specPath, 'utf8'));
    specs.push({
      dirName: entry.name,
      id: extractSpecIdFromDirName(entry.name),
      acIds,
      tests: new Map(),
    });
  }

  for (const file of await collectTestFiles(root)) {
    const rel = relative(root, file).replaceAll('\\', '/');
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

  const reportsDir = join(root, 'reports');
  await mkdir(reportsDir, { recursive: true });
  await writeFile(join(reportsDir, 'traceability.md'), `${lines.join('\n')}\n`, 'utf8');
  console.log(`✓ traceability: спек ${specs.length} → reports/traceability.md`);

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
