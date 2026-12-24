/**
 * Снимок исходника тестового файла без комментариев и содержимого литералов.
 *
 * Используется тремя проверками (спека 024, AC-4/AC-5/AC-6):
 * - подсчётом тестов в count-tests.mjs;
 * - проверкой наличия утверждений expect( в sdd-gate.mjs;
 * - поиском пустышек expect(<литерал>).toBe(<тот же литерал>).
 *
 * Возвращает текст той же длины, где символы комментариев и содержимого
 * строковых/шаблонных литералов заменены пробелами. Переводы строк сохранены,
 * поэтому номера строк в сообщениях об ошибках совпадают с файлом.
 * Выражения внутри `${…}` обрабатываются как код.
 *
 * Ограничение: вложенные обратные кавычки внутри `${…}` не поддерживаются.
 * @param {string} text
 * @returns {string}
 */
/** Символы кода, после которых `/` начинает литерал регулярного выражения. */
const REGEX_PREFIX_CHARS = '([,=:[!&|?{};+-*%^<>~';
/** Ключевые слова, после которых `/` начинает литерал регулярного выражения. */
const REGEX_PREFIX_WORDS = [
  'return',
  'typeof',
  'case',
  'in',
  'of',
  'delete',
  'void',
  'throw',
  'new',
  'yield',
  'await',
  'else',
  'do',
];

export function codeOnly(text) {
  const out = text.split('');
  let i = 0;
  let lastChar = '';
  let word = '';

  const hide = (index) => {
    if (out[index] !== '\n' && out[index] !== '\r') {
      out[index] = ' ';
    }
  };

  const hideRange = (from, to) => {
    for (let k = from; k < to; k++) {
      hide(k);
    }
  };

  const scanRegex = () => {
    const start = i;
    let inClass = false;
    i++;
    while (i < text.length) {
      const ch = text[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '\n') {
        break;
      }
      if (ch === '[') {
        inClass = true;
      } else if (ch === ']') {
        inClass = false;
      } else if (ch === '/' && !inClass) {
        i++;
        break;
      }
      i++;
    }
    hideRange(start, i);
    lastChar = '/';
    word = '';
  };

  const isRegexStart = () =>
    lastChar === '' || REGEX_PREFIX_CHARS.includes(lastChar) || REGEX_PREFIX_WORDS.includes(word);

  const scanTemplate = () => {
    while (i < text.length && text[i] !== '`') {
      if (text[i] === '\\' && i + 1 < text.length) {
        hide(i);
        i++;
        hide(i);
        i++;
        continue;
      }
      if (text[i] === '$' && text[i + 1] === '{') {
        i += 2;
        scanCode(true);
        continue;
      }
      hide(i);
      i++;
    }
    if (i < text.length) {
      hide(i);
      i++;
    }
    lastChar = '`';
    word = '';
  };

  function scanCode(stopAtBrace) {
    let depth = 0;
    while (i < text.length) {
      const ch = text[i];
      const next = text[i + 1];

      if (ch === '/' && next === '/') {
        const start = i;
        while (i < text.length && text[i] !== '\n') {
          i++;
        }
        hideRange(start, i);
        continue;
      }

      if (ch === '/' && next === '*') {
        const start = i;
        i += 2;
        while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
          i++;
        }
        i = Math.min(i + 2, text.length);
        hideRange(start, i);
        continue;
      }

      if (ch === '/' && isRegexStart()) {
        scanRegex();
        continue;
      }

      if (ch === "'" || ch === '"') {
        const quote = ch;
        const start = i;
        i++;
        while (i < text.length && text[i] !== quote) {
          if (text[i] === '\\' && i + 1 < text.length) {
            i += 2;
            continue;
          }
          if (text[i] === '\n') {
            break;
          }
          i++;
        }
        if (i < text.length && text[i] === quote) {
          i++;
        }
        hideRange(start, i);
        lastChar = quote;
        word = '';
        continue;
      }

      if (ch === '`') {
        hide(i);
        i++;
        scanTemplate();
        continue;
      }

      if (stopAtBrace) {
        if (ch === '{') {
          depth++;
        }
        if (ch === '}') {
          if (depth === 0) {
            i++;
            return;
          }
          depth--;
        }
      }

      if (!/\s/.test(ch)) {
        lastChar = ch;
        word = /[A-Za-z_$]/.test(ch) ? `${word}${ch}` : '';
      }
      i++;
    }
  }

  scanCode(false);
  return out.join('');
}
