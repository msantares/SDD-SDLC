#!/usr/bin/env node
/**
 * Counts test declarations in every test file and writes packages/sdd-kit/test-count-baseline.json.
 *
 * The baseline is the regression floor for the number of tests: the gate fails
 * when a file declares fewer tests than recorded here.
 *
 * Usage:
 *   node packages/sdd-kit/src/count-tests.mjs
 *   node packages/sdd-kit/src/count-tests.mjs --root <dir>
 */
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASELINE_NAME = 'test-count-baseline.json';
const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.angular',
  'coverage',
  'out-tsc',
  'stryker',
  'reports',
  'playwright-report',
  'test-results',
]);
export const TEST_ROOTS = ['apps/web/src', 'e2e', 'packages/sdd-kit/tests'];
const TEST_FILE_PATTERN = /\.(spec|test)\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const TEST_DECLARATION_PATTERN =
  /(^|[^\w.])(it|test)(\.(each|skip|only|concurrent|failing)\s*\()?\s*\(/g;

function parseRoot(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root') {
      const value = argv[i + 1];
      if (value === undefined) {
        console.error('✖  --root требует путь к корню');
        process.exit(1);
      }
      return resolve(value);
    }
  }
  return resolve(import.meta.dirname, '..', '..', '..');
}

export function countTests(text) {
  return [...text.matchAll(TEST_DECLARATION_PATTERN)].length;
}

export async function collectTestFiles(root) {
  const found = [];
  for (const dir of TEST_ROOTS) {
    const absolute = join(root, dir);
    if (existsSync(absolute)) {
      await collectIn(absolute, root, found);
    }
  }
  return found.sort();
}

async function collectIn(dir, root, found) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) {
        continue;
      }
      await collectIn(join(dir, entry.name), root, found);
      continue;
    }
    if (TEST_FILE_PATTERN.test(entry.name)) {
      found.push(join(dir, entry.name));
    }
  }
  return found;
}

async function buildBaseline(root) {
  const baseline = {};
  for (const file of await collectTestFiles(root)) {
    baseline[relative(root, file).replaceAll('\\', '/')] = countTests(await readFile(file, 'utf8'));
  }
  return baseline;
}

async function main() {
  const root = parseRoot(process.argv.slice(2));
  const baseline = await buildBaseline(root);

  if (Object.keys(baseline).length === 0) {
    console.error('✖  не найдено ни одного тестового файла');
    process.exit(1);
  }

  const kitDir = join(root, 'packages', 'sdd-kit');
  await mkdir(kitDir, { recursive: true });
  await writeFile(join(kitDir, BASELINE_NAME), `${JSON.stringify(baseline, null, 2)}\n`, 'utf8');
  console.log(
    `✓ test-count: файлов ${Object.keys(baseline).length} → packages/sdd-kit/${BASELINE_NAME}`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  await main();
}
