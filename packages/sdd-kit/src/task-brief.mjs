#!/usr/bin/env node
/**
 * Собирает markdown-бриф задачи для субагента из данных спеки (спека 27, AC-1).
 *
 * Usage:
 *   node packages/sdd-kit/src/task-brief.mjs --spec <номер-имя> --task <N> [--root <dir>] [--files a,b]
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AC_SECTION_PATTERN,
  HEADING_PATTERN,
  TASK_LINE_PATTERN,
  isValidSpecDirName,
  mentionedAcIds,
  parseRoot,
  specDirNumber,
} from './spec-parse.mjs';

const RED_PHASE_MIN_SPEC_NUMBER = 24;
const AC_LINE_PATTERN = /^\s*-\s+\*\*AC-(\d+)\.\*\*/;
const OUT_OF_SCOPE_PATTERN = /^##\s+Вне области\s*$/;

function sectionBody(text, headingPattern) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => headingPattern.test(line));
  if (start === -1) {
    return '';
  }
  const collected = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (HEADING_PATTERN.test(lines[i])) {
      break;
    }
    collected.push(lines[i]);
  }
  while (collected.length > 0 && collected[0].trim() === '') {
    collected.shift();
  }
  while (collected.length > 0 && collected[collected.length - 1].trim() === '') {
    collected.pop();
  }
  return collected.join('\n');
}

function findTaskLine(tasksText, task) {
  for (const line of tasksText.split(/\r?\n/)) {
    const match = TASK_LINE_PATTERN.exec(line);
    if (match && Number(match[2]) === task) {
      return line.trim();
    }
  }
  return null;
}

/**
 * Чистая функция: возвращает markdown-бриф задачи (спека 27, AC-1).
 * @param {{ specId: string, specText: string, planText: string, tasksText: string, task: number, files?: string[] }} input
 * @returns {string}
 */
export function buildBrief({ specId, specText, planText, tasksText, task, files = [] }) {
  void planText;
  const taskLine = findTaskLine(tasksText, task);
  if (taskLine === null) {
    throw new Error(`Задача ${task} не найдена в tasks.md`);
  }

  const acceptance = sectionBody(specText, AC_SECTION_PATTERN);
  const acLines = new Map();
  for (const line of acceptance.split(/\r?\n/)) {
    const match = AC_LINE_PATTERN.exec(line);
    if (match !== null) {
      acLines.set(match[1], line.trim());
    }
  }
  const acText = mentionedAcIds(taskLine)
    .map((id) => acLines.get(String(id)))
    .filter((line) => line !== undefined)
    .join('\n');
  const outOfScope = sectionBody(specText, OUT_OF_SCOPE_PATTERN);
  const filesText =
    files.length > 0 ? files.map((file) => `- \`${file}\``).join('\n') : 'не заданы';
  const redPhase =
    specDirNumber(specId) >= RED_PHASE_MIN_SPEC_NUMBER
      ? `reports/red-phase/${specId}-task-${task}.json`
      : 'не требуется';

  return [
    `# Бриф задачи ${specId} — задача ${task}`,
    '',
    '## Задача',
    '',
    taskLine,
    '',
    '## Критерии приёмки',
    '',
    acText || 'не заданы',
    '',
    '## Вне области',
    '',
    outOfScope || 'не заданы',
    '',
    '## Файлы',
    '',
    filesText,
    '',
    '## Артефакт red-фазы',
    '',
    redPhase,
    '',
    '## Проверки',
    '',
    '- `npm run verify`',
    '- `npm run format:check`',
    '',
  ].join('\n');
}

function parseArgs(argv) {
  const args = { spec: '', task: Number.NaN, files: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--spec') {
      args.spec = argv[++i] ?? '';
    } else if (arg === '--task') {
      args.task = Number(argv[++i]);
    } else if (arg === '--files') {
      args.files = (argv[++i] ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return args;
}

async function main() {
  const argv = process.argv.slice(2);
  const root = parseRoot(argv);
  const { spec, task, files } = parseArgs(argv);

  if (!isValidSpecDirName(spec)) {
    console.error('✖ --spec требует имя каталога спеки вида <номер>-имя');
    process.exit(1);
  }
  if (!Number.isInteger(task) || task < 1) {
    console.error('✖ --task требует номер задачи');
    process.exit(1);
  }

  const specDir = join(root, 'specs', spec);
  const specPath = join(specDir, 'spec.md');
  const tasksPath = join(specDir, 'tasks.md');
  if (!existsSync(specPath) || !existsSync(tasksPath)) {
    console.error(`✖ спека specs/${spec} не найдена`);
    process.exit(1);
  }

  const planPath = join(specDir, 'plan.md');
  const specText = await readFile(specPath, 'utf8');
  const planText = existsSync(planPath) ? await readFile(planPath, 'utf8') : '';
  const tasksText = await readFile(tasksPath, 'utf8');
  const brief = buildBrief({ specId: spec, specText, planText, tasksText, task, files });

  const outFile = join(root, 'reports', 'briefs', `${spec}-task-${task}.md`);
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, brief, 'utf8');
  console.log(`✓ task-brief: ${relative(root, outFile).replaceAll('\\', '/')}`);
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  await main();
}
