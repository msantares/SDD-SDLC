#!/usr/bin/env node
/**
 * Validates the state of specs/:
 * - task checkboxes must form a continuous [x] prefix;
 * - the status in spec.md must agree with task marks (implemented vs [ ], draft/review vs [x]);
 * - every AC-N declared in spec.md must be mentioned by a task, literally or inside a range such as `AC-2…AC-6`.
 *
 * Structural rules (files, sections, statuses, references) are owned by scripts/spec-check.mjs.
 *
 * Usage:
 *   node scripts/sdd-gate.mjs
 *   node scripts/sdd-gate.mjs --root <dir>
 */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { BASELINE_NAME, collectTestFiles, countTests } from './count-tests.mjs';

const STATUS_PATTERN = /^status:\s*([a-z-]+)\s*$/m;
const SPEC_DIR_PATTERN = /^\d{3}-[a-z0-9][a-z0-9-]*$/;
const TASK_LINE_PATTERN = /^\s*-\s\[([ xX])\]\s+(\d+)\./;
const RANGE_PATTERNS = [/AC-(\d+)\s*…\s*AC-(\d+)/g, /AC-(\d+)\s*-\s*AC-(\d+)/g];
const AC_ID_PATTERN = /AC-(\d+)/g;
// Объявление критерия приёмки: строка вида `- **AC-1.**`. Обычный `AC-\d+`
// встречается и в тексте (ссылки на чужие AC, примеры) — такие упоминания не
// должны считаться критериями приёмки этой спеки: иначе спека 019, ссылающаяся
// на AC-1...AC-16 чужих спецификаций, требовала бы тестов на 16 AC вместо 6.
const AC_DECLARATION_PATTERN = /^\s*-\s+\*\*AC-(\d+)\.\*\*/gm;
const AC_SECTION_PATTERN = /^##\s+Критерии приёмки\s*$/;
const HEADING_PATTERN = /^##\s+/;
const OPEN_QUESTIONS_PATTERN = /^#{1,6}\s+Открытые вопросы/;

const errors = [];

function addError(file, message) {
  errors.push(`${file}: ${message}`);
}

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

function parseTasks(text) {
  const tasks = [];
  for (const line of text.split(/\r?\n/)) {
    if (OPEN_QUESTIONS_PATTERN.test(line)) {
      break;
    }
    const match = TASK_LINE_PATTERN.exec(line);
    if (match) {
      tasks.push({ number: match[2], checked: match[1] === 'x' || match[1] === 'X', line });
    }
  }
  return tasks;
}

function checkTaskOrder(tasks, file) {
  let seenUnchecked = false;
  for (const task of tasks) {
    if (!task.checked) {
      seenUnchecked = true;
    } else if (seenUnchecked) {
      addError(file, `задача ${task.number} отмечена, но предыдущая задача не отмечена`);
    }
  }
}

function checkStatusAgainstTasks(status, tasks, file) {
  if (status === 'implemented') {
    const un = tasks.find((task) => !task.checked);
    if (un) {
      addError(file, `status "implemented", но есть неотмеченная задача ${un.number}`);
    }
  } else if (status === 'draft' || status === 'review') {
    const checked = tasks.find((task) => task.checked);
    if (checked) {
      addError(file, `status "${status}", но есть отмеченная задача ${checked.number}`);
    }
  }
}

function extractAcIds(specText) {
  const section = acceptanceSection(specText);
  const declared = new Set();
  for (const match of section.matchAll(AC_DECLARATION_PATTERN)) {
    declared.add(match[1]);
  }
  // Fallback для спек, где AC не оформлены списком `- **AC-N.**` (например
  // 014 с форматом `AC-1:`): тогда берём все упоминания, как раньше.
  if (declared.size === 0) {
    for (const match of section.matchAll(AC_ID_PATTERN)) {
      declared.add(match[1]);
    }
  }
  return [...declared].sort((a, b) => Number(a) - Number(b));
}

/**
 * AC ids are read from the "Критерии приёмки" section only: the same numbers
 * appear in the context of other specs and must not be counted as this spec's ACs.
 * Falls back to the whole text when the section is missing (spec-check.mjs rejects that).
 */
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

function collectMentionedIds(tasks) {
  const mentioned = new Set();
  for (const task of tasks) {
    for (const match of task.line.matchAll(AC_ID_PATTERN)) {
      mentioned.add(match[1]);
    }
    for (const pattern of RANGE_PATTERNS) {
      for (const match of task.line.matchAll(pattern)) {
        const from = Number(match[1]);
        const to = Number(match[2]);
        for (let n = Math.min(from, to); n <= Math.max(from, to); n++) {
          mentioned.add(String(n));
        }
      }
    }
  }
  return mentioned;
}

function checkAcCoverage(specText, tasks, file) {
  const acIds = extractAcIds(specText);
  const mentioned = collectMentionedIds(tasks);
  for (const id of acIds) {
    if (!mentioned.has(id)) {
      addError(file, `AC-${id} не упомянут задачей`);
    }
  }
}

async function checkPackageJson(root) {
  const pkgPath = join(root, 'package.json');
  if (!existsSync(pkgPath)) {
    return;
  }
  let pkg;
  try {
    pkg = JSON.parse(await readFile(pkgPath, 'utf8'));
  } catch {
    addError(pkgPath, 'не удалось разобрать JSON');
    return;
  }
  const scripts =
    typeof pkg === 'object' &&
    pkg !== null &&
    typeof pkg.scripts === 'object' &&
    pkg.scripts !== null
      ? pkg.scripts
      : {};
  if (typeof scripts['sdd:gate'] !== 'string' || scripts['sdd:gate'].trim() === '') {
    addError(pkgPath, 'нет скрипта "sdd:gate"');
  }
  const verify = typeof scripts.verify === 'string' ? scripts.verify : '';
  const steps = verify.split('&&').map((step) => step.trim());
  const specIndex = steps.indexOf('npm run spec:check');
  const gateIndex = steps.indexOf('npm run sdd:gate');
  if (specIndex === -1) {
    addError(pkgPath, 'в "verify" нет шага "npm run spec:check"');
  }
  if (gateIndex === -1) {
    addError(pkgPath, 'в "verify" нет шага "npm run sdd:gate"');
  }
  if (specIndex !== -1 && gateIndex !== -1 && gateIndex !== specIndex + 1) {
    addError(pkgPath, 'в "verify" шаг "npm run sdd:gate" не сразу после "npm run spec:check"');
  }
}

function stripFrontmatter(text) {
  if (!text.startsWith('---')) {
    return { frontmatter: '', body: text };
  }
  const end = text.indexOf('\n---', 3);
  if (end === -1) {
    return { frontmatter: '', body: text };
  }
  return { frontmatter: text.slice(3, end), body: text.slice(end + 4) };
}

function normalizeLine(line) {
  return line.trim().replace(/\s+/g, ' ');
}

function isReferenceLine(line) {
  return line.includes('SKILL.md') || line.includes('AGENTS.md');
}

async function checkLiteralDuplicates(root) {
  const agentsPath = join(root, 'AGENTS.md');
  const skillPath = join(root, '.opencode/skills/sdd/SKILL.md');

  let agentsContent;
  let skillContent;

  if (!existsSync(agentsPath)) {
    return;
  }

  if (!existsSync(skillPath)) {
    return;
  }

  try {
    agentsContent = await readFile(agentsPath, 'utf8');
    skillContent = await readFile(skillPath, 'utf8');
  } catch {
    return;
  }

  const agentsLines = new Set(
    agentsContent
      .split(/\r?\n/)
      .map(normalizeLine)
      .filter((line) => line.length >= 40 && !isReferenceLine(line)),
  );

  const skillLines = new Set(
    skillContent
      .split(/\r?\n/)
      .map(normalizeLine)
      .filter((line) => line.length >= 40 && !isReferenceLine(line)),
  );

  for (const line of agentsLines) {
    if (skillLines.has(line)) {
      addError('AGENTS.md', `строка дублирует текст из SKILL.md: "${line}"`);
    }
  }
}

function parsePermissions(frontmatter) {
  const rules = [];
  let current = null;
  for (const rawLine of frontmatter.split(/\r?\n/)) {
    const line = rawLine.trim();
    // Имя action может содержать подчёркивание: `dev_tools`. Пока regex был
    // `[a-z]+`, правила dev_tools молча игнорировались парсером.
    const action = /^-\s*action:\s*([a-z_]+)\s*$/.exec(line);
    if (action) {
      if (current !== null) {
        rules.push(current);
      }
      current = { action: action[1], resource: '', effect: '' };
      continue;
    }
    if (current === null) {
      continue;
    }
    const resource = /^resource:\s*(.+?)\s*$/.exec(line);
    if (resource) {
      current.resource = resource[1].replace(/^['"]|['"]$/g, '');
      continue;
    }
    const effect = /^effect:\s*([a-z]+)\s*$/.exec(line);
    if (effect) {
      current.effect = effect[1];
    }
  }
  if (current !== null) {
    rules.push(current);
  }
  return rules;
}

function hasRule(rules, action, resource, effect) {
  return rules.some(
    (rule) => rule.action === action && rule.resource === resource && rule.effect === effect,
  );
}

const GUARDED_AGENTS = ['sdd-impl.md', 'sdd-test.md', 'sdd-orchestrator.md'];
// P1-1 (спека 002, AC-15): пути, которые выносят вердикт работе sdd-impl.
// Реализатор не должен иметь на них edit allow — иначе может ослабить гейт
// (`scripts/**`, включая sdd-gate.mjs) и сделать `npm run verify` зелёным.
const FORBIDDEN_IMPL_EDITS = [
  'packages/sdd-kit/**',
  'package.json',
  'package-lock.json',
  '.opencode/commands/**',
  '.opencode/skills/**',
  'AGENTS.md',
  '.opencode/agents/**',
  'specs/**',
];
// Команды проверок sdd-impl вызывает через action `dev_tools` (плагин
// `.opencode/plugins/dev-tools.ts`), а не через `shell`: shell у агентов
// запрещён полностью (см. docs/rules/dev_tools.md). Требовать shell allow —
// баг гейта: такого правила в агенте быть не должно.
const REQUIRED_IMPL_DEV_TOOLS = [
  'npm run *',
  'node packages/sdd-kit/src/cloudflare-error-parser.mjs *',
];

function checkImplPermissions(rules, file) {
  for (const resource of FORBIDDEN_IMPL_EDITS) {
    if (hasRule(rules, 'edit', resource, 'allow')) {
      addError(file, `недопустимый edit allow на ${resource}`);
    }
  }
  for (const resource of REQUIRED_IMPL_DEV_TOOLS) {
    if (!hasRule(rules, 'dev_tools', resource, 'allow')) {
      addError(file, `нет dev_tools allow на ${resource}`);
    }
  }
}

async function checkAgents(root) {
  const dir = join(root, '.opencode', 'agents');
  if (!existsSync(dir)) {
    return;
  }
  const entries = (await readdir(dir, { withFileTypes: true })).filter(
    (entry) => entry.isFile() && entry.name.endsWith('.md'),
  );
  if (entries.length === 0) {
    return;
  }
  const specsAllow = [];
  for (const entry of entries) {
    const file = join(dir, entry.name);
    const { frontmatter, body } = stripFrontmatter(await readFile(file, 'utf8'));
    const rules = parsePermissions(frontmatter);
    if (GUARDED_AGENTS.includes(entry.name) && !hasRule(rules, 'edit', '*', 'deny')) {
      addError(file, 'нет правила edit: resource "*", effect "deny"');
    }
    if (hasRule(rules, 'edit', 'specs/**', 'allow')) {
      specsAllow.push(entry.name);
    }
    if (entry.name === 'sdd-impl.md') {
      checkImplPermissions(rules, file);
    }
    for (const line of body.split(/\r?\n/)) {
      if (line.includes('SKILL.md') && !line.includes(SKILL_REFERENCE)) {
        addError(file, `ссылка на SKILL.md должна вести на ${SKILL_REFERENCE}`);
      }
    }
  }
  if (specsAllow.join(',') !== 'sdd-spec.md') {
    addError(
      join(dir, 'sdd-spec.md'),
      `только sdd-spec.md должен иметь edit allow на specs/**; найдено: ${specsAllow.join(', ') || 'нет'}`,
    );
  }
}

const COMMAND_FILES = ['sdd.md', 'verify.md', 'review.md', 'spec-check.md'];
const COMMANDS_WITH_ARG = ['sdd.md', 'review.md'];
const SKILL_REFERENCE = '.opencode/skills/sdd/SKILL.md';

async function checkCommands(root) {
  const dir = join(root, '.opencode', 'commands');
  if (!existsSync(dir)) {
    return;
  }
  const entries = (await readdir(dir, { withFileTypes: true })).filter(
    (entry) => entry.isFile() && entry.name.endsWith('.md'),
  );
  const names = entries.map((entry) => entry.name).sort();
  const expected = [...COMMAND_FILES].sort();
  if (names.join(',') !== expected.join(',')) {
    addError(
      dir,
      `команд должно быть ровно ${expected.length}: ${expected.join(', ')}; найдено: ${names.join(', ') || 'нет'}`,
    );
  }
  const skillFile = join(root, SKILL_REFERENCE);
  const skillBody = existsSync(skillFile)
    ? stripFrontmatter(await readFile(skillFile, 'utf8')).body
    : '';
  const skillLines = new Set(
    skillBody
      .split(/\r?\n/)
      .map(normalizeLine)
      .filter((line) => line.length >= 40 && !isReferenceLine(line)),
  );
  for (const entry of entries) {
    const file = join(dir, entry.name);
    const { body } = stripFrontmatter(await readFile(file, 'utf8'));
    const lines = body.split(/\r?\n/);
    const content = [...lines];
    while (content.length > 0 && content[0].trim() === '') {
      content.shift();
    }
    while (content.length > 0 && content[content.length - 1].trim() === '') {
      content.pop();
    }
    if (content.length > 10) {
      addError(file, `тело команды длиннее 10 строк (${content.length})`);
    }
    const numbered = lines.filter((line) => /^\s*\d+[.)]\s+/.test(line)).length;
    if (numbered >= 3) {
      addError(file, 'нумерованный алгоритм из 3 и более шагов');
    }
    if (COMMANDS_WITH_ARG.includes(entry.name) && !/\$1|\$ARGUMENTS/.test(body)) {
      addError(file, 'нет $1 или $ARGUMENTS для аргумента');
    }
    if (!body.includes(SKILL_REFERENCE)) {
      addError(file, `нет ссылки на ${SKILL_REFERENCE}`);
    }
    for (const line of lines) {
      const normalized = normalizeLine(line);
      if (normalized.length >= 40 && !isReferenceLine(normalized) && skillLines.has(normalized)) {
        addError(file, 'строка дублирует регламент SKILL.md');
      }
    }
  }
}

const SKILL_HEADINGS = [
  '## Инварианты',
  '## Definition of Done',
  '## Порядок конвейера',
  '## Шаблон спеки',
  '## Готовность задачи',
];

async function checkSkill(root) {
  const file = join(root, SKILL_REFERENCE);
  if (!existsSync(file)) {
    return;
  }
  const text = await readFile(file, 'utf8');
  const { frontmatter, body } = stripFrontmatter(text);
  if (!/^name:\s*\S+/m.test(frontmatter)) {
    addError(file, 'нет поля name во frontmatter');
  }
  if (!/^description:\s*\S+/m.test(frontmatter)) {
    addError(file, 'нет поля description во frontmatter');
  }
  const lines = body.split(/\r?\n/);
  for (const heading of SKILL_HEADINGS) {
    const index = lines.findIndex((line) => line.trim() === heading);
    if (index === -1) {
      addError(file, `нет заголовка "${heading}"`);
      continue;
    }
    let filled = false;
    for (let i = index + 1; i < lines.length; i++) {
      if (/^#{1,2}\s/.test(lines[i])) {
        break;
      }
      if (lines[i].trim() !== '') {
        filled = true;
        break;
      }
    }
    if (!filled) {
      addError(file, `пустое тело под "${heading}"`);
    }
  }
}

async function validateSpec(root, dirName) {
  const dir = join(root, 'specs', dirName);
  const specPath = join(dir, 'spec.md');
  const tasksPath = join(dir, 'tasks.md');
  if (!existsSync(specPath) || !existsSync(tasksPath)) {
    return;
  }
  const spec = await readFile(specPath, 'utf8');
  const tasksText = await readFile(tasksPath, 'utf8');
  const statusMatch = STATUS_PATTERN.exec(spec);
  const status = statusMatch ? statusMatch[1] : undefined;
  const tasks = parseTasks(tasksText);
  checkTaskOrder(tasks, tasksPath);
  checkStatusAgainstTasks(status, tasks, specPath);
  checkAcCoverage(spec, tasks, tasksPath);
}

// Объявление вида `// spec: NNN`, `// spec: NNN-name` или
// `// spec: specs/NNN-name/spec.md`. Идентификатор спеки — первые три цифры
// (id каталога `specs/NNN-имя/`), остальное — человекочитаемое уточнение.
// Раньше паттерн требовал только `[0-9,\s]+`: объявления с дефисом и путём
// (формат, который требует спека 018 AC-4) не распознавались, и гейт каскадом
// ругался «нет объявления» и «AC не упомянут ни в одном тесте».
const SPEC_DECLARATION_PATTERN = /^[ \t]*\/\/[ \t]*spec:[ \t]*(.+)$/gm;
const SPEC_ID_PATTERN = /\b(\d{3})\b/;
const TEST_TITLE_PATTERN =
  /(?:\bit|\btest|\bdescribe)(?:\.[A-Za-z]+)*\s*(?:\([^)]*\)\s*)?\(\s*(?:`([^`]*)`|'([^']*)'|"([^"]*)")/g;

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

function extractTestAcIds(text) {
  const ids = new Set();
  for (const match of text.matchAll(TEST_TITLE_PATTERN)) {
    const title = match[1] ?? match[2] ?? match[3] ?? '';
    for (const ac of title.matchAll(AC_ID_PATTERN)) {
      ids.add(ac[1]);
    }
  }
  return [...ids];
}

/**
 * AC ↔ test: every AC of a spec must be mentioned in a test title of a file
 * that declares this spec, and every AC label in a test must exist in its spec.
 * Skipped for fixture roots that contain no test files at all.
 */
async function checkAcTestLinks(root, dirNames) {
  const specs = [];
  for (const dirName of dirNames) {
    const specPath = join(root, 'specs', dirName, 'spec.md');
    if (!existsSync(specPath)) {
      continue;
    }
    specs.push({
      dirName,
      id: dirName.slice(0, 3),
      acIds: extractAcIds(await readFile(specPath, 'utf8')),
    });
  }

  const testFiles = await collectTestFiles(root);
  if (testFiles.length === 0) {
    return;
  }

  const covered = new Map();
  for (const file of testFiles) {
    const rel = relative(root, file).replaceAll('\\', '/');
    const text = await readFile(file, 'utf8');
    const declared = extractSpecDeclarations(text);
    const acIds = extractTestAcIds(text);

    if (acIds.length === 0) {
      if (declared.length > 0) {
        addError(rel, 'объявлена спека, но в названиях тестов нет ни одной AC-метки');
      }
      continue;
    }
    if (declared.length === 0) {
      addError(rel, 'есть AC-метки, но нет объявления "// spec: NNN"');
      continue;
    }

    if (declared.length > 1) {
      addError(
        rel,
        `файл объявляет ${declared.length} спеки (${declared.join(', ')}), допустима одна`,
      );
      continue;
    }

    const spec = specs.find((candidate) => candidate.id === declared[0]);
    if (spec === undefined) {
      addError(rel, `объявление ведёт на несуществующую спеку ${declared[0]}`);
      continue;
    }
    for (const id of acIds) {
      if (!spec.acIds.includes(id)) {
        addError(rel, `фантомная метка AC-${id}: нет в specs/${spec.dirName}`);
      }
    }
    const seen = covered.get(spec.dirName) ?? new Set();
    for (const id of acIds) {
      seen.add(id);
    }
    covered.set(spec.dirName, seen);
  }

  for (const spec of specs) {
    const seen = covered.get(spec.dirName) ?? new Set();
    for (const id of spec.acIds) {
      if (!seen.has(id)) {
        addError(`specs/${spec.dirName}/spec.md`, `AC-${id} не упомянут ни в одном тесте`);
      }
    }
  }
}

/**
 * The test-count baseline is the floor for the number of tests per file:
 * a file may not lose tests and may not be deleted without updating the baseline.
 * Skipped while scripts/test-count-baseline.json does not exist.
 */
async function checkTestCountBaseline(root) {
  const baselinePath = join(root, 'packages', 'sdd-kit', BASELINE_NAME);
  if (!existsSync(baselinePath)) {
    return;
  }

  let baseline;
  try {
    baseline = JSON.parse(await readFile(baselinePath, 'utf8'));
  } catch {
    addError(baselinePath, 'не удалось разобрать JSON');
    return;
  }
  if (typeof baseline !== 'object' || baseline === null || Array.isArray(baseline)) {
    addError(baselinePath, 'ожидался объект вида {"путь": число}');
    return;
  }

  const actual = new Map();
  for (const file of await collectTestFiles(root)) {
    actual.set(
      relative(root, file).replaceAll('\\', '/'),
      countTests(await readFile(file, 'utf8')),
    );
  }

  for (const [file, expected] of Object.entries(baseline)) {
    const found = actual.get(file);
    if (found === undefined) {
      addError(baselinePath, `${file} удалён, но есть в baseline`);
      continue;
    }
    if (typeof expected !== 'number' || found < expected) {
      addError(baselinePath, `${file}: тестов ${found}, в baseline ${expected}`);
    }
  }
}

function report() {
  if (errors.length > 0) {
    for (const line of errors) {
      console.error(`✖  ${line}`);
    }
    console.error(`\nsdd-gate: ошибок ${errors.length}`);
    process.exit(1);
  }
  console.log('✓ sdd-gate: спеки в порядке');
}

async function main() {
  const root = parseRoot(process.argv.slice(2));
  await checkPackageJson(root);
  await checkSkill(root);
  await checkAgents(root);
  await checkCommands(root);
  await checkLiteralDuplicates(root);
  const specsDir = join(root, 'specs');
  let entries;
  try {
    entries = await readdir(specsDir, { withFileTypes: true });
  } catch {
    addError('specs', `каталог ${specsDir} не найден`);
    report();
    return;
  }
  const dirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => SPEC_DIR_PATTERN.test(name));
  if (dirNames.length === 0) {
    addError('specs', 'нет ни одной спеки в формате specs/NNN-имя/');
  }
  for (const dirName of dirNames) {
    await validateSpec(root, dirName);
  }
  await checkAcTestLinks(root, dirNames);
  await checkTestCountBaseline(root);
  report();
}

await main();
