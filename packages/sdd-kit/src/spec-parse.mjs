/**
 * Единый источник правил разбора спек для SDD-тулинга.
 *
 * Сюда вынесены паттерны и функции, которые раньше дублировались в
 * sdd-gate.mjs, traceability.mjs, generate-index.mjs и spec-check.mjs
 * (спека 021, AC-2/AC-3). Формат номера спеки — натуральное число без
 * ведущих нулей (`[1-9]\d*`): каталоги `specs/1-task-board/`, `specs/1000-auth/`.
 * Ведущий ноль недопустим (AC-16).
 */
import { resolve } from 'node:path';

/** Имя каталога спеки: номер без ведущих нулей, затем slug. */
export const SPEC_DIR_PATTERN = /^[1-9]\d*-[a-z0-9][a-z0-9-]*$/;

/** Идентификатор спеки: первое число без ведущих нулей в строке. */
export const SPEC_ID_PATTERN = /\b([1-9]\d*)\b/;

/** Ссылка на спеку в тексте: `specs/12-имя` или `SPEC-12`. */
export const REFERENCE_PATTERN = /(?:specs\/|SPEC-)([1-9]\d*)/g;

/** Значение `status:` во frontmatter. */
export const STATUS_PATTERN = /^status:\s*([a-z-]+)\s*$/m;

/**
 * Разбор frontmatter: блок между `---` в первой строке и закрывающей `---`.
 * Возвращает поля как строки или `null`, если frontmatter отсутствует или не
 * закрыт. В отличие от `STATUS_PATTERN`, ищет поля только в начале файла
 * (спека 23, AC-1/AC-2).
 * @param {string} text
 * @returns {Record<string, string> | null}
 */
export function parseFrontMatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (match === null) {
    return null;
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

/** Строка задачи `- [ ] 1.` / `- [x] 1.`. */
export const TASK_LINE_PATTERN = /^\s*-\s\[([ xX])\]\s+(\d+)\./;

/** Объявление критерия приёмки: строка вида `- **AC-1.**`. */
export const AC_DECLARATION_PATTERN = /^\s*-\s+\*\*AC-(\d+)\.\*\*/gm;

/** Упоминание AC с границами слова. */
export const AC_ID_PATTERN = /\bAC-(\d+)\b/g;

/** Диапазоны AC: `AC-2…AC-6` и `AC-2-AC-6`. */
export const RANGE_PATTERNS = [/AC-(\d+)\s*…\s*AC-(\d+)/g, /AC-(\d+)\s*-\s*AC-(\d+)/g];

/**
 * Паттерн секции «Критерии приёмки». Раньше расходился между sdd-gate.mjs
 * (`^##\s+…\s*$`) и traceability.mjs (`^#{2,3}\s*…\b`); здесь один вариант,
 * покрывающий оба уровня заголовка (AC-3).
 */
export const AC_SECTION_PATTERN = /^#{2,3}\s*Критерии приёмки\s*$/;

/**
 * Граница секции «Критерии приёмки»: заголовок второго уровня. Подзаголовки
 * `###` внутри секции (блоки AC) не прерывают её — иначе AC из последующих
 * блоков терялись бы при разборе (регрессия спеки 2).
 */
export const HEADING_PATTERN = /^##\s+/;

/** Раздел «Открытые вопросы» — граница разбора задач. */
export const OPEN_QUESTIONS_PATTERN = /^#{1,6}\s+Открытые вопросы/;

/** Объявление `// spec: …` в первых строках тестового файла. */
export const SPEC_DECLARATION_PATTERN = /^[ \t]*\/\/[ \t]*spec:[ \t]*(.+)$/gm;

/** Название теста it/test/describe с первым строковым аргументом. */
export const TEST_TITLE_PATTERN =
  /(?:\bit|\btest|\bdescribe)(?:\.[A-Za-z]+)*\s*(?:\([^)]*\)\s*)?\(\s*(?:`([^`]*)`|'([^']*)'|"([^"]*)")/g;

/**
 * Валидность имени каталога спеки. Ведущий ноль (001-x, 0123-x) — ошибка.
 * @param {string} name
 * @returns {boolean}
 */
export function isValidSpecDirName(name) {
  return SPEC_DIR_PATTERN.test(name);
}

/**
 * Идентификатор спеки из имени каталога: всё до первого `-`.
 * Раньше было `dirName.slice(0, 3)`, что при 1000+ спек склеивало `1000` и `100`.
 * @param {string} name
 * @returns {string | null}
 */
export function extractSpecIdFromDirName(name) {
  const dash = name.indexOf('-');
  if (dash <= 0) {
    return null;
  }
  const id = name.slice(0, dash);
  return isValidSpecDirName(name) ? id : null;
}

/** Числовое значение номера спеки из имени каталога (для сортировки). */
export function specDirNumber(name) {
  const id = extractSpecIdFromDirName(name);
  return id === null ? Number.POSITIVE_INFINITY : Number(id);
}

/**
 * Секция «Критерии приёмки» из текста spec.md. Если секции нет — весь текст
 * (spec-check.mjs отдельно ругается на её отсутствие).
 * @param {string} specText
 * @returns {string}
 */
export function acceptanceSection(specText) {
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

/**
 * Идентификаторы AC спеки: из объявлений `- **AC-N.**`, при их отсутствии —
 * из любых упоминаний в секции критериев.
 * @param {string} specText
 * @returns {string[]}
 */
export function extractAcIds(specText) {
  const section = acceptanceSection(specText);
  const declared = new Set();
  for (const match of section.matchAll(AC_DECLARATION_PATTERN)) {
    declared.add(match[1]);
  }
  if (declared.size === 0) {
    for (const match of section.matchAll(AC_ID_PATTERN)) {
      declared.add(match[1]);
    }
  }
  return [...declared].sort((a, b) => Number(a) - Number(b));
}

/**
 * Идентификаторы AC, упомянутые в строке задачи: одиночные `AC-N` и диапазоны
 * `AC-2…AC-6` / `AC-2-AC-6` (спека 27, AC-1).
 * @param {string} taskLine
 * @returns {number[]}
 */
export function mentionedAcIds(taskLine) {
  const ids = new Set();
  for (const pattern of RANGE_PATTERNS) {
    for (const match of taskLine.matchAll(pattern)) {
      const from = Number(match[1]);
      const to = Number(match[2]);
      for (let n = Math.min(from, to); n <= Math.max(from, to); n++) {
        ids.add(n);
      }
    }
  }
  for (const match of taskLine.matchAll(AC_ID_PATTERN)) {
    ids.add(Number(match[1]));
  }
  return [...ids].sort((a, b) => a - b);
}

/**
 * Идентификаторы спеки из объявлений `// spec: …` в первых 20 строках файла.
 * @param {string} text
 * @returns {string[]}
 */
export function extractSpecDeclarations(text) {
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

/**
 * Названия всех тестов it/test/describe в файле.
 * @param {string} text
 * @returns {string[]}
 */
export function extractTestTitles(text) {
  const titles = [];
  for (const match of text.matchAll(TEST_TITLE_PATTERN)) {
    titles.push(match[1] ?? match[2] ?? match[3] ?? '');
  }
  return titles;
}

/**
 * Идентификаторы AC, упомянутые в названиях тестов файла.
 * @param {string} text
 * @returns {string[]}
 */
export function extractTestAcIds(text) {
  const ids = new Set();
  for (const title of extractTestTitles(text)) {
    for (const match of title.matchAll(AC_ID_PATTERN)) {
      ids.add(match[1]);
    }
  }
  return [...ids];
}

/**
 * Разбор корня репозитория из аргументов командной строки (`--root <dir>`).
 * Без флага — корень репозитория, вычисленный от расположения этого модуля.
 * @param {string[]} argv
 * @param {string} [fallbackRoot]
 * @returns {string}
 */
export function parseRoot(argv, fallbackRoot) {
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
  return fallbackRoot !== undefined ? fallbackRoot : resolve(import.meta.dirname, '..', '..', '..');
}

/** Убирает флаг `--json` из аргументов и возвращает его наличие. */
export function hasJsonFlag(argv) {
  return argv.includes('--json');
}
