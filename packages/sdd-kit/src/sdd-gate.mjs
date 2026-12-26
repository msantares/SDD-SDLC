#!/usr/bin/env node
/**
 * Validates the state of specs/:
 * - task checkboxes must form a continuous [x] prefix;
 * - the status in spec.md must agree with task marks (implemented vs [ ], draft/review vs [x]);
 * - every AC-N declared in spec.md must be mentioned by a task, literally or inside a range such as `AC-2…AC-6`;
 * - every AC of a spec must be covered by a test that declares this spec.
 *
 * Structural rules (files, sections, statuses, references) are owned by scripts/spec-check.mjs.
 *
 * Checks are pure: each returns a list of error strings instead of writing to a
 * global array, so the module can be imported by meta-tests (spec 021, AC-1).
 *
 * Usage:
 *   node packages/sdd-kit/src/sdd-gate.mjs
 *   node packages/sdd-kit/src/sdd-gate.mjs --root <dir>
 *   node packages/sdd-kit/src/sdd-gate.mjs --json
 */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASELINE_NAME, collectTestFiles, countTests } from './count-tests.mjs';
import { codeOnly } from './test-source.mjs';
import {
  OPEN_QUESTIONS_PATTERN,
  STATUS_PATTERN,
  TASK_LINE_PATTERN,
  extractAcIds,
  extractSpecDeclarations,
  extractSpecIdFromDirName,
  extractTestAcIds,
  hasJsonFlag,
  isValidSpecDirName,
  mentionedAcIds,
  parseRoot,
} from './spec-parse.mjs';

/** Формат ошибки гейта: `<файл>: <сообщение>`. */
function err(file, message) {
  return `${file}: ${message}`;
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
  const errors = [];
  let seenUnchecked = false;
  for (const task of tasks) {
    if (!task.checked) {
      seenUnchecked = true;
    } else if (seenUnchecked) {
      errors.push(err(file, `задача ${task.number} отмечена, но предыдущая задача не отмечена`));
    }
  }
  return errors;
}

function checkStatusAgainstTasks(status, tasks, file) {
  const errors = [];
  if (status === 'implemented') {
    const un = tasks.find((task) => !task.checked);
    if (un) {
      errors.push(err(file, `status "implemented", но есть неотмеченная задача ${un.number}`));
    }
  } else if (status === 'draft' || status === 'review') {
    const checked = tasks.find((task) => task.checked);
    if (checked) {
      errors.push(err(file, `status "${status}", но есть отмеченная задача ${checked.number}`));
    }
  }
  return errors;
}

function collectMentionedIds(tasks) {
  const mentioned = new Set();
  for (const task of tasks) {
    for (const id of mentionedAcIds(task.line)) {
      mentioned.add(String(id));
    }
  }
  return mentioned;
}

function checkAcCoverage(specText, tasks, file) {
  const errors = [];
  const acIds = extractAcIds(specText);
  const mentioned = collectMentionedIds(tasks);
  for (const id of acIds) {
    if (!mentioned.has(id)) {
      errors.push(err(file, `AC-${id} не упомянут задачей`));
    }
  }
  return errors;
}

export async function checkPackageJson(root) {
  const pkgPath = join(root, 'package.json');
  if (!existsSync(pkgPath)) {
    return [];
  }
  let pkg;
  try {
    pkg = JSON.parse(await readFile(pkgPath, 'utf8'));
  } catch {
    return [err(pkgPath, 'не удалось разобрать JSON')];
  }
  const scripts =
    typeof pkg === 'object' &&
    pkg !== null &&
    typeof pkg.scripts === 'object' &&
    pkg.scripts !== null
      ? pkg.scripts
      : {};
  const errors = [];
  if (typeof scripts['sdd:gate'] !== 'string' || scripts['sdd:gate'].trim() === '') {
    errors.push(err(pkgPath, 'нет скрипта "sdd:gate"'));
  }
  const verify = typeof scripts.verify === 'string' ? scripts.verify : '';
  const steps = verify.split('&&').map((step) => step.trim());
  const specIndex = steps.indexOf('npm run spec:check');
  const gateIndex = steps.indexOf('npm run sdd:gate');
  if (specIndex === -1) {
    errors.push(err(pkgPath, 'в "verify" нет шага "npm run spec:check"'));
  }
  if (gateIndex === -1) {
    errors.push(err(pkgPath, 'в "verify" нет шага "npm run sdd:gate"'));
  }
  if (specIndex !== -1 && gateIndex !== -1 && gateIndex !== specIndex + 1) {
    errors.push(
      err(pkgPath, 'в "verify" шаг "npm run sdd:gate" не сразу после "npm run spec:check"'),
    );
  }
  return errors;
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

function isComparableLine(line) {
  return line.length >= 40 && !isReferenceLine(line);
}

function comparableLines(text) {
  return text.split(/\r?\n/).map(normalizeLine).filter(isComparableLine);
}

export async function checkLiteralDuplicates(root) {
  const agentsPath = join(root, 'AGENTS.md');
  const skillPath = join(root, '.opencode/skills/sdd/SKILL.md');

  if (!existsSync(agentsPath) || !existsSync(skillPath)) {
    return [];
  }

  let agentsContent;
  let skillContent;
  try {
    agentsContent = await readFile(agentsPath, 'utf8');
    skillContent = await readFile(skillPath, 'utf8');
  } catch {
    return [];
  }

  // Единственный источник регламента — SKILL.md: его строки сверяются с AGENTS.md
  // и с телом каждого промпта агента (спека 25, AC-2).
  const skillLines = new Set(comparableLines(stripFrontmatter(skillContent).body));
  const errors = [];

  for (const line of new Set(comparableLines(agentsContent))) {
    if (skillLines.has(line)) {
      errors.push(err('AGENTS.md', `строка дублирует текст из SKILL.md: "${line}"`));
    }
  }

  const agentsDir = join(root, '.opencode', 'agents');
  if (!existsSync(agentsDir)) {
    return errors;
  }

  let agentNames;
  try {
    agentNames = (await readdir(agentsDir)).filter((name) => name.endsWith('.md'));
  } catch {
    return errors;
  }

  for (const name of agentNames) {
    let content;
    try {
      content = await readFile(join(agentsDir, name), 'utf8');
    } catch {
      continue;
    }
    for (const line of new Set(comparableLines(stripFrontmatter(content).body))) {
      if (skillLines.has(line)) {
        errors.push(
          err(`.opencode/agents/${name}`, `строка дублирует текст из SKILL.md: "${line}"`),
        );
      }
    }
  }

  return errors;
}

const RULE_LINK_PATTERN = /docs\/rules\/([A-Za-z0-9._-]+\.md)/g;

/**
 * Проверяет, что ссылки `docs/rules/<имя>.md` в теле промптов агентов ведут на
 * существующие модули (спека 27, AC-10). Ошибка содержит путь файла и строку.
 * @param {string} root
 * @returns {Promise<string[]>}
 */
export async function checkRuleLinks(root) {
  const agentsDir = join(root, '.opencode', 'agents');
  if (!existsSync(agentsDir)) {
    return [];
  }
  let names;
  try {
    names = (await readdir(agentsDir)).filter((name) => name.endsWith('.md')).sort();
  } catch {
    return [];
  }

  const errors = [];
  for (const name of names) {
    let content;
    try {
      content = await readFile(join(agentsDir, name), 'utf8');
    } catch {
      continue;
    }
    const lines = content.split(/\r?\n/);
    let start = 0;
    if (lines[0] === '---') {
      const close = lines.indexOf('---', 1);
      if (close !== -1) {
        start = close + 1;
      }
    }
    for (let index = start; index < lines.length; index++) {
      for (const match of lines[index].matchAll(RULE_LINK_PATTERN)) {
        const target = `docs/rules/${match[1]}`;
        if (!existsSync(join(root, target))) {
          errors.push(
            err(
              `.opencode/agents/${name}:${index + 1}`,
              `ссылка ${target} ведёт на отсутствующий файл`,
            ),
          );
        }
      }
    }
  }
  return errors;
}

const SEMANTIC_MIN_WORD_LENGTH = 6;

function semanticKey(line) {
  const words = line
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= SEMANTIC_MIN_WORD_LENGTH);
  if (words.length === 0) {
    return null;
  }
  return [...new Set(words)].sort().join(' ');
}

/**
 * Ищет семантические дубли строк (спека 27, AC-13): одинаковый набор значимых
 * слов (длина ≥ 6, без регистра, пунктуации и порядка) в строках ≥ 40 символов
 * из разных файлов промптов и модулей `docs/rules/*.md`.
 * @param {string} root
 * @returns {Promise<string[]>}
 */
export async function checkSemanticDuplicates(root) {
  const agentsDir = join(root, '.opencode', 'agents');
  const rulesDir = join(root, 'docs', 'rules');
  const files = [];
  try {
    for (const name of (await readdir(agentsDir)).filter((n) => n.endsWith('.md')).sort()) {
      files.push({ file: `.opencode/agents/${name}`, path: join(agentsDir, name), strip: true });
    }
  } catch {
    // нет каталога промптов — проверять нечего
  }
  try {
    for (const name of (await readdir(rulesDir)).filter((n) => n.endsWith('.md')).sort()) {
      files.push({ file: `docs/rules/${name}`, path: join(rulesDir, name), strip: false });
    }
  } catch {
    // нет каталога модулей — проверять нечего
  }

  const seen = new Map();
  const errors = [];
  for (const entry of files) {
    let content;
    try {
      content = await readFile(entry.path, 'utf8');
    } catch {
      continue;
    }
    const body = entry.strip ? stripFrontmatter(content).body : content;
    for (const rawLine of body.split(/\r?\n/)) {
      const line = normalizeLine(rawLine);
      // Те же фильтры, что и у дословных дублей: строки короче 40 символов и
      // ссылки на единственный источник (SKILL.md / AGENTS.md) не сравниваются.
      if (!isComparableLine(line)) {
        continue;
      }
      const key = semanticKey(line);
      if (key === null) {
        continue;
      }
      const previous = seen.get(key);
      if (previous === undefined) {
        seen.set(key, { file: entry.file, line });
        continue;
      }
      if (previous.file === entry.file) {
        continue;
      }
      errors.push(err(entry.file, `семантический дубль строки из ${previous.file}: "${line}"`));
    }
  }
  return errors;
}

export function parsePermissions(frontmatter) {
  const rules = [];
  let current = null;
  for (const rawLine of frontmatter.split(/\r?\n/)) {
    const line = rawLine.trim();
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
const REQUIRED_IMPL_DEV_TOOLS = [
  'npm run *',
  'node packages/sdd-kit/src/cloudflare-error-parser.mjs *',
];

function checkImplPermissions(rules, file) {
  const errors = [];
  for (const resource of FORBIDDEN_IMPL_EDITS) {
    if (hasRule(rules, 'edit', resource, 'allow')) {
      errors.push(err(file, `недопустимый edit allow на ${resource}`));
    }
  }
  for (const resource of REQUIRED_IMPL_DEV_TOOLS) {
    if (!hasRule(rules, 'dev_tools', resource, 'allow')) {
      errors.push(err(file, `нет dev_tools allow на ${resource}`));
    }
  }
  return errors;
}

export async function checkAgents(root) {
  const dir = join(root, '.opencode', 'agents');
  if (!existsSync(dir)) {
    return [];
  }
  const entries = (await readdir(dir, { withFileTypes: true })).filter(
    (entry) => entry.isFile() && entry.name.endsWith('.md'),
  );
  if (entries.length === 0) {
    return [];
  }
  const errors = [];
  const specsAllow = [];
  for (const entry of entries) {
    const file = join(dir, entry.name);
    const { frontmatter, body } = stripFrontmatter(await readFile(file, 'utf8'));
    const rules = parsePermissions(frontmatter);
    if (GUARDED_AGENTS.includes(entry.name) && !hasRule(rules, 'edit', '*', 'deny')) {
      errors.push(err(file, 'нет правила edit: resource "*", effect "deny"'));
    }
    if (hasRule(rules, 'edit', 'specs/**', 'allow')) {
      specsAllow.push(entry.name);
    }
    if (entry.name === 'sdd-impl.md') {
      errors.push(...checkImplPermissions(rules, file));
    }
    for (const line of body.split(/\r?\n/)) {
      if (line.includes('SKILL.md') && !line.includes(SKILL_REFERENCE)) {
        errors.push(err(file, `ссылка на SKILL.md должна вести на ${SKILL_REFERENCE}`));
      }
    }
  }
  if (specsAllow.join(',') !== 'sdd-spec.md') {
    errors.push(
      err(
        join(dir, 'sdd-spec.md'),
        `только sdd-spec.md должен иметь edit allow на specs/**; найдено: ${specsAllow.join(', ') || 'нет'}`,
      ),
    );
  }
  return errors;
}

const COMMAND_FILES = ['sdd.md', 'verify.md', 'review.md', 'spec-check.md'];
const COMMANDS_WITH_ARG = ['sdd.md', 'review.md'];
const SKILL_REFERENCE = '.opencode/skills/sdd/SKILL.md';

export async function checkCommands(root) {
  const dir = join(root, '.opencode', 'commands');
  if (!existsSync(dir)) {
    return [];
  }
  const entries = (await readdir(dir, { withFileTypes: true })).filter(
    (entry) => entry.isFile() && entry.name.endsWith('.md'),
  );
  const errors = [];
  const names = entries.map((entry) => entry.name).sort();
  const expected = [...COMMAND_FILES].sort();
  if (names.join(',') !== expected.join(',')) {
    errors.push(
      err(
        dir,
        `команд должно быть ровно ${expected.length}: ${expected.join(', ')}; найдено: ${names.join(', ') || 'нет'}`,
      ),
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
      errors.push(err(file, `тело команды длиннее 10 строк (${content.length})`));
    }
    const numbered = lines.filter((line) => /^\s*\d+[.)]\s+/.test(line)).length;
    if (numbered >= 3) {
      errors.push(err(file, 'нумерованный алгоритм из 3 и более шагов'));
    }
    if (COMMANDS_WITH_ARG.includes(entry.name) && !/\$1|\$ARGUMENTS/.test(body)) {
      errors.push(err(file, 'нет $1 или $ARGUMENTS для аргумента'));
    }
    if (!body.includes(SKILL_REFERENCE)) {
      errors.push(err(file, `нет ссылки на ${SKILL_REFERENCE}`));
    }
    for (const line of lines) {
      const normalized = normalizeLine(line);
      if (normalized.length >= 40 && !isReferenceLine(normalized) && skillLines.has(normalized)) {
        errors.push(err(file, 'строка дублирует регламент SKILL.md'));
      }
    }
  }
  return errors;
}

const SKILL_HEADINGS = [
  '## Инварианты',
  '## Definition of Done',
  '## Порядок конвейера',
  '## Шаблон спеки',
  '## Готовность задачи',
];

export async function checkSkill(root) {
  const file = join(root, SKILL_REFERENCE);
  if (!existsSync(file)) {
    return [];
  }
  const errors = [];
  const text = await readFile(file, 'utf8');
  const { frontmatter, body } = stripFrontmatter(text);
  if (!/^name:\s*\S+/m.test(frontmatter)) {
    errors.push(err(file, 'нет поля name во frontmatter'));
  }
  if (!/^description:\s*\S+/m.test(frontmatter)) {
    errors.push(err(file, 'нет поля description во frontmatter'));
  }
  const lines = body.split(/\r?\n/);
  for (const heading of SKILL_HEADINGS) {
    const index = lines.findIndex((line) => line.trim() === heading);
    if (index === -1) {
      errors.push(err(file, `нет заголовка "${heading}"`));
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
      errors.push(err(file, `пустое тело под "${heading}"`));
    }
  }
  return errors;
}

export async function validateSpec(root, dirName) {
  const dir = join(root, 'specs', dirName);
  const specPath = join(dir, 'spec.md');
  const tasksPath = join(dir, 'tasks.md');
  if (!existsSync(specPath) || !existsSync(tasksPath)) {
    return [];
  }
  const spec = await readFile(specPath, 'utf8');
  const tasksText = await readFile(tasksPath, 'utf8');
  const statusMatch = STATUS_PATTERN.exec(spec);
  const status = statusMatch ? statusMatch[1] : undefined;
  const tasks = parseTasks(tasksText);
  return [
    ...checkTaskOrder(tasks, tasksPath),
    ...checkStatusAgainstTasks(status, tasks, specPath),
    ...checkAcCoverage(spec, tasks, tasksPath),
  ];
}

/**
 * Кэш чтения тестовых файлов в пределах одного прогона гейта (AC-7): список
 * файлов и их содержимое читаются один раз, даже если проверки вызывают
 * несколько раз. Создаётся в collectErrors и передаётся в проверки.
 */
function createFileCache() {
  return { files: null, contents: new Map() };
}

async function cachedCollectTestFiles(root, cache) {
  if (cache.files === null) {
    cache.files = await collectTestFiles(root);
  }
  return cache.files;
}

async function cachedReadFile(file, cache) {
  let content = cache.contents.get(file);
  if (content === undefined) {
    content = await readFile(file, 'utf8');
    cache.contents.set(file, content);
  }
  return content;
}

/**
 * AC ↔ test: every AC of a spec must be mentioned in a test title of a file
 * that declares this spec, and every AC label in a test must exist in its spec.
 * Skipped for fixture roots that contain no test files at all.
 * The coverage requirement applies only to active specs (review, approved,
 * implemented): draft has no red-phase tests yet, archived is out of the
 * pipeline.
 */
export async function checkAcTestLinks(root, dirNames, cache = createFileCache()) {
  const errors = [];
  const specs = [];
  for (const dirName of dirNames) {
    const specPath = join(root, 'specs', dirName, 'spec.md');
    if (!existsSync(specPath)) {
      continue;
    }
    const specText = await readFile(specPath, 'utf8');
    specs.push({
      dirName,
      id: extractSpecIdFromDirName(dirName),
      status: STATUS_PATTERN.exec(specText)?.[1],
      acIds: extractAcIds(specText),
    });
  }

  const testFiles = await cachedCollectTestFiles(root, cache);
  if (testFiles.length === 0) {
    return errors;
  }

  const covered = new Map();
  for (const file of testFiles) {
    const rel = relative(root, file).replaceAll('\\', '/');
    const text = await cachedReadFile(file, cache);
    const declared = extractSpecDeclarations(text);
    const acIds = extractTestAcIds(text);

    if (acIds.length === 0) {
      if (declared.length > 0) {
        errors.push(err(rel, 'объявлена спека, но в названиях тестов нет ни одной AC-метки'));
      }
      continue;
    }
    if (declared.length === 0) {
      errors.push(err(rel, 'есть AC-метки, но нет объявления "// spec: <номер>-имя"'));
      continue;
    }

    if (declared.length > 1) {
      errors.push(
        err(
          rel,
          `файл объявляет ${declared.length} спеки (${declared.join(', ')}), допустима одна`,
        ),
      );
      continue;
    }

    const spec = specs.find((candidate) => candidate.id === declared[0]);
    if (spec === undefined) {
      errors.push(err(rel, `объявление ведёт на несуществующую спеку ${declared[0]}`));
      continue;
    }
    for (const id of acIds) {
      if (!spec.acIds.includes(id)) {
        errors.push(err(rel, `фантомная метка AC-${id}: нет в specs/${spec.dirName}`));
      }
    }
    const seen = covered.get(spec.dirName) ?? new Set();
    for (const id of acIds) {
      seen.add(id);
    }
    covered.set(spec.dirName, seen);
  }

  for (const spec of specs) {
    // draft-спека ещё не одобрена (тесты red-фазы пишутся после approved),
    // archived выведена из конвейера — требование «каждый AC покрыт тестом»
    // применяется только к review, approved и implemented.
    if (spec.status === 'draft' || spec.status === 'archived') {
      continue;
    }
    const seen = covered.get(spec.dirName) ?? new Set();
    for (const id of spec.acIds) {
      if (!seen.has(id)) {
        errors.push(err(`specs/${spec.dirName}/spec.md`, `AC-${id} не упомянут ни в одном тесте`));
      }
    }
  }
  return errors;
}

/**
 * Минимальный номер спеки, для которой требуется артефакт red-фазы (спека 024,
 * AC-3). Для более ранних спек red-фаза прошла до внедрения правила.
 */
const RED_PHASE_MIN_SPEC_NUMBER = 24;
const RED_PHASE_DIR = 'reports/red-phase';

function isLiteral(value) {
  if (/^(true|false|null|undefined)$/.test(value)) {
    return true;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(value)) {
    return true;
  }
  if (/^'(?:[^'\\]|\\.)*'$/.test(value) || /^"(?:[^"\\]|\\.)*"$/.test(value)) {
    return true;
  }
  return /^`[^`]*`$/.test(value) && !value.includes('${');
}

/** Текст внутри скобок, начиная с `open` — индекс открывающей `(`. */
function readParenGroup(text, open) {
  let depth = 0;
  let quote = null;
  let i = open;
  while (i < text.length) {
    const ch = text[i];
    if (quote !== null) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      i++;
      continue;
    }
    if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') {
        i++;
      }
      continue;
    }
    if (ch === '/' && text[i + 1] === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        i++;
      }
      i += 2;
      continue;
    }
    if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth--;
      if (depth === 0) {
        return { content: text.slice(open + 1, i), end: i };
      }
    }
    i++;
  }
  return null;
}

/**
 * Утверждения-пустышки `expect(<литерал>).toBe(<тот же литерал>)` (спека 024,
 * AC-5). Ищутся по коду без строк и комментариев, значения аргументов берутся
 * из исходного текста.
 * @param {string} text
 * @param {string} code результат codeOnly(text)
 * @returns {{ line: number, snippet: string }[]}
 */
function findStubAssertions(text, code) {
  const results = [];
  for (const match of code.matchAll(/\bexpect\s*\(/g)) {
    const open = code.indexOf('(', match.index);
    const first = readParenGroup(text, open);
    if (first === null) {
      continue;
    }
    let j = first.end + 1;
    while (j < text.length && /\s/.test(text[j])) {
      j++;
    }
    if (!text.startsWith('.toBe', j)) {
      continue;
    }
    j += '.toBe'.length;
    while (j < text.length && /\s/.test(text[j])) {
      j++;
    }
    if (text[j] !== '(') {
      continue;
    }
    const second = readParenGroup(text, j);
    if (second === null) {
      continue;
    }
    const left = first.content.trim();
    const right = second.content.trim();
    if (left === right && isLiteral(left)) {
      results.push({
        line: text.slice(0, match.index).split('\n').length,
        snippet: `expect(${left}).toBe(${right})`,
      });
    }
  }
  return results;
}

/**
 * Тестовые файлы с объявлением `// spec:` обязаны содержать утверждения, а
 * пустышки вида `expect(true).toBe(true)` — ошибка (спека 024, AC-4/AC-5).
 * @param {string} root
 * @param {{ files: string[] | null, contents: Map<string, string> }} [cache]
 * @returns {Promise<string[]>}
 */
export async function checkTestAssertions(root, cache = createFileCache()) {
  const errors = [];
  for (const file of await cachedCollectTestFiles(root, cache)) {
    const text = await cachedReadFile(file, cache);
    if (extractSpecDeclarations(text).length === 0) {
      continue;
    }
    const rel = relative(root, file).replaceAll('\\', '/');
    const code = codeOnly(text);
    if (extractTestAcIds(text).length > 0 && !/\bexpect\s*\(/.test(code)) {
      errors.push(err(rel, 'есть AC-метки, но в коде теста нет ни одного утверждения expect('));
    }
    for (const stub of findStubAssertions(text, code)) {
      errors.push(err(rel, `строка ${stub.line}: ${stub.snippet} — утверждение-пустышка`));
    }
  }
  return errors;
}

/**
 * Артефакт red-фазы `reports/red-phase/<spec-id>-task-<N>.json` обязателен для
 * каждой отмеченной задачи спеки с номером ≥ 24 (спека 024, AC-1/AC-2/AC-3).
 * @param {string} root
 * @param {string[]} dirNames
 * @returns {Promise<string[]>}
 */
export async function checkRedPhaseEvidence(root, dirNames) {
  const errors = [];
  for (const dirName of dirNames) {
    const number = Number(extractSpecIdFromDirName(dirName));
    if (!Number.isInteger(number) || number < RED_PHASE_MIN_SPEC_NUMBER) {
      continue;
    }
    const tasksPath = join(root, 'specs', dirName, 'tasks.md');
    if (!existsSync(tasksPath)) {
      continue;
    }
    const tasks = parseTasks(await readFile(tasksPath, 'utf8'));
    for (const task of tasks) {
      if (!task.checked) {
        continue;
      }
      const rel = `${RED_PHASE_DIR}/${dirName}-task-${task.number}.json`;
      const file = join(root, rel);
      if (!existsSync(file)) {
        errors.push(err(rel, `нет артефакта red-фазы для задачи ${task.number}`));
        continue;
      }
      let data;
      try {
        data = JSON.parse(await readFile(file, 'utf8'));
      } catch {
        errors.push(err(rel, 'не удалось разобрать JSON'));
        continue;
      }
      if (typeof data !== 'object' || data === null || Array.isArray(data)) {
        errors.push(err(rel, 'ожидался JSON-объект'));
        continue;
      }
      if (data.spec !== dirName) {
        errors.push(err(rel, `spec "${data.spec}" не совпадает с "${dirName}"`));
      }
      if (data.task !== Number(task.number)) {
        errors.push(err(rel, `task ${data.task} не совпадает с задачей ${task.number}`));
      }
      if (typeof data.exitCode !== 'number' || data.exitCode === 0) {
        errors.push(err(rel, `exitCode должен быть ненулевым, получено ${data.exitCode}`));
      }
      if (!Array.isArray(data.tests) || data.tests.length === 0) {
        errors.push(err(rel, 'tests должен быть непустым массивом'));
      } else {
        for (const test of data.tests) {
          if (typeof test !== 'string' || !existsSync(join(root, test))) {
            errors.push(err(rel, `путь из tests не существует: ${test}`));
          }
        }
      }
      if (typeof data.at !== 'string' || Number.isNaN(Date.parse(data.at))) {
        errors.push(err(rel, `at должен быть датой ISO-8601, получено ${data.at}`));
      }
    }
  }
  return errors;
}

/**
 * The test-count baseline is the floor for the number of tests per file.
 * Skipped while packages/sdd-kit/test-count-baseline.json does not exist.
 */
export async function checkTestCountBaseline(root, cache = createFileCache()) {
  const baselinePath = join(root, 'packages', 'sdd-kit', BASELINE_NAME);
  if (!existsSync(baselinePath)) {
    return [];
  }

  let baseline;
  try {
    baseline = JSON.parse(await readFile(baselinePath, 'utf8'));
  } catch {
    return [err(baselinePath, 'не удалось разобрать JSON')];
  }
  if (typeof baseline !== 'object' || baseline === null || Array.isArray(baseline)) {
    return [err(baselinePath, 'ожидался объект вида {"путь": число}')];
  }

  const errors = [];
  const actual = new Map();
  for (const file of await cachedCollectTestFiles(root, cache)) {
    actual.set(
      relative(root, file).replaceAll('\\', '/'),
      countTests(await cachedReadFile(file, cache)),
    );
  }

  for (const [file, expected] of Object.entries(baseline)) {
    const found = actual.get(file);
    if (found === undefined) {
      errors.push(err(baselinePath, `${file} удалён, но есть в baseline`));
      continue;
    }
    if (typeof expected !== 'number' || found < expected) {
      errors.push(err(baselinePath, `${file}: тестов ${found}, в baseline ${expected}`));
    }
  }
  return errors;
}

/**
 * Собирает все ошибки гейта для корня `root`. Чистая функция: не печатает и
 * не завершает процесс (AC-1). Имена каталогов `specs/`, не соответствующие
 * формату, — ошибка, а не тихий пропуск (AC-9).
 * @param {string} root
 * @returns {Promise<string[]>}
 */
export async function collectErrors(root) {
  const errors = [];
  // Общий кэш чтения тестовых файлов: список и содержимое читаются один раз
  // за прогон (AC-7), независимо от числа проверок, которые их запрашивают.
  const cache = createFileCache();
  errors.push(...(await checkPackageJson(root)));
  errors.push(...(await checkSkill(root)));
  errors.push(...(await checkAgents(root)));
  errors.push(...(await checkCommands(root)));
  errors.push(...(await checkLiteralDuplicates(root)));
  errors.push(...(await checkRuleLinks(root)));
  errors.push(...(await checkSemanticDuplicates(root)));

  const specsDir = join(root, 'specs');
  let entries;
  try {
    entries = await readdir(specsDir, { withFileTypes: true });
  } catch {
    errors.push(err('specs', `каталог ${specsDir} не найден`));
    return errors;
  }

  const dirNames = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    if (!isValidSpecDirName(entry.name)) {
      errors.push(
        err(
          'specs',
          `каталог ${entry.name} не соответствует формату specs/<номер>-имя/ (номер — натуральное число без ведущих нулей)`,
        ),
      );
      continue;
    }
    dirNames.push(entry.name);
  }

  if (dirNames.length === 0) {
    errors.push(err('specs', 'нет ни одной спеки в формате specs/<номер>-имя/'));
  }
  for (const dirName of dirNames) {
    errors.push(...(await validateSpec(root, dirName)));
  }
  errors.push(...(await checkAcTestLinks(root, dirNames, cache)));
  errors.push(...(await checkTestAssertions(root, cache)));
  errors.push(...(await checkTestCountBaseline(root, cache)));
  errors.push(...(await checkRedPhaseEvidence(root, dirNames)));
  return errors;
}

function report(errors, json) {
  if (json) {
    // JSON печатается в stdout независимо от кода выхода (AC-19, AC-20).
    process.stdout.write(`${JSON.stringify({ ok: errors.length === 0, errors }, null, 2)}\n`);
    if (errors.length > 0) {
      process.exit(1);
    }
    return;
  }
  if (errors.length > 0) {
    for (const line of errors) {
      console.error(`✖  ${line}`);
    }
    console.error(`\nsdd-gate: ошибок ${errors.length}`);
    process.exit(1);
  }
  console.log('✓ sdd-gate: спеки в порядке');
}

export async function main() {
  const argv = process.argv.slice(2);
  const root = parseRoot(argv);
  const json = hasJsonFlag(argv);
  const errors = await collectErrors(root);
  report(errors, json);
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  await main();
}
