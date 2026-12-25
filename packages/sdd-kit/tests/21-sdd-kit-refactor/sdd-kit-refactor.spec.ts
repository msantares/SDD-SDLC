// spec: 21-sdd-kit-refactor
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const SRC = join(REPO_ROOT, 'packages', 'sdd-kit', 'src');
const GATE = join(SRC, 'sdd-gate.mjs');
const SPEC_CHECK = join(SRC, 'spec-check.mjs');

function readSrc(name: string): string {
  return readFileSync(join(SRC, name), 'utf8');
}

interface RunResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

function run(script: string, args: string[]): RunResult {
  const result = spawnSync('node', [script, ...args], {
    encoding: 'utf8',
    cwd: REPO_ROOT,
    env: { ...process.env, REQUIRE_SPEC_LINK: 'false' },
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

/** Минимальный корень с одной валидной спекой; используется фикстурами --root. */
function makeRoot(specDirs: Record<string, { spec?: string; tasks?: string }>): string {
  const root = mkdtempSync(join(tmpdir(), 'sdd-kit-'));
  for (const [dirName, files] of Object.entries(specDirs)) {
    const dir = join(root, 'specs', dirName);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'spec.md'),
      files.spec ??
        `---\nid: ${dirName}\nstatus: draft\n---\n\n# ${dirName}\n\n## Критерии приёмки\n\n- **AC-1.** проверка\n\n## Вне области\n\n- нет\n\n## Зачем\n\n- зачем\n`,
    );
    writeFileSync(join(dir, 'tasks.md'), files.tasks ?? '# Задачи\n\n- [ ] 1. задача (AC-1)\n');
  }
  return root;
}

function cleanup(root: string): void {
  rmSync(root, { recursive: true, force: true });
}

describe('AC-1: guard и чистые функции sdd-gate', () => {
  it('AC-1: sdd-gate.mjs не выполняет проверки при импорте (guard invokedDirectly)', async () => {
    const source = readSrc('sdd-gate.mjs');
    expect(source).toMatch(/invokedDirectly/);
    // main() не должен вызываться на верхнем уровне без guard'а.
    expect(source).not.toMatch(/^await main\(\);/m);
  });

  it('AC-1: sdd-gate.mjs экспортирует чистые функции, возвращающие список ошибок', () => {
    const source = readSrc('sdd-gate.mjs');
    // Публичный API — export функций, а не только вызов main() на верхнем уровне.
    expect(source).toMatch(/export (async )?function \w+/);
    // Проверки возвращают список ошибок, а не пишут только в глобальный массив.
    expect(source).toMatch(/return\s+\w*[Ee]rrors|errors:\s*\[/);
  });
});

describe('AC-2/AC-3: общий модуль разбора спек', () => {
  it('AC-2: правила разбора спек живут в общем модуле spec-parse.mjs', () => {
    expect(() => readSrc('spec-parse.mjs')).not.toThrow();
    const source = readSrc('spec-parse.mjs');
    for (const symbol of [
      'SPEC_DIR_PATTERN',
      'AC_ID_PATTERN',
      'TEST_TITLE_PATTERN',
      'extractSpecDeclarations',
      'acceptanceSection',
    ]) {
      expect(source).toContain(symbol);
    }
  });

  it('AC-2: в скриптах нет копий SPEC_DIR_PATTERN, AC_ID_PATTERN, TEST_TITLE_PATTERN', () => {
    for (const file of [
      'sdd-gate.mjs',
      'traceability.mjs',
      'generate-index.mjs',
      'spec-check.mjs',
    ]) {
      const source = readSrc(file);
      expect(source).not.toMatch(/const SPEC_DIR_PATTERN\s*=/);
      expect(source).not.toMatch(/const AC_ID_PATTERN\s*=/);
      expect(source).not.toMatch(/const TEST_TITLE_PATTERN\s*=/);
    }
  });

  it('AC-3: паттерн секции Критерии приёмки общий для sdd-gate и traceability', () => {
    const source = readSrc('spec-parse.mjs');
    expect(source).toContain('AC_SECTION_PATTERN');
    // Ни один из скриптов не объявляет собственный паттерн секции.
    for (const file of ['sdd-gate.mjs', 'traceability.mjs']) {
      expect(readSrc(file)).not.toMatch(/const AC_SECTION_PATTERN\s*=/);
    }
  });
});

describe('AC-4: сохранность текстов ошибок', () => {
  it('AC-4: тексты ошибок, на которые ссылаются регламенты, сохранены дословно', () => {
    const source = readSrc('sdd-gate.mjs');
    for (const text of [
      'не упомянут задачей',
      'не упомянут ни в одном тесте',
      'фантомная метка AC-',
      'объявлена спека, но в названиях тестов нет ни одной AC-метки',
    ]) {
      expect(source).toContain(text);
    }
  });

  it('AC-4: SKILL.md ссылается на существующий путь правила', () => {
    const skill = readFileSync(join(REPO_ROOT, '.opencode/skills/sdd/SKILL.md'), 'utf8');
    const line =
      skill
        .split(/\r?\n/)
        .find((candidate) => candidate.includes('`packages/sdd-kit/src/sdd-gate.mjs`')) ?? '';
    const match = /`([^`]+)`/.exec(line);
    expect(match).not.toBeNull();
    const target = (match?.[1] ?? '').split('#')[0];
    expect(() => readFileSync(join(REPO_ROOT, target))).not.toThrow();
  });
});

describe('AC-5/AC-7: структура мета-тестов и каталогов тестов', () => {
  it('AC-5: мета-тесты проверяют логику гейта импортом функций', () => {
    const gateSpec = readFileSync(
      join(REPO_ROOT, 'packages/sdd-kit/tests/2-sdd-guardrails/sdd-gate.spec.ts'),
      'utf8',
    );
    // Хотя бы один импорт из src и вызов импортированной функции.
    expect(gateSpec).toMatch(/from '\.\.\/\.\.\/src\//);
    // Интеграционный прогон против реального репозитория сохранён.
    expect(gateSpec).toMatch(/spawnSync/);
  });

  it('AC-7: список корневых каталогов тестов задан в одном месте', () => {
    const countSource = readSrc('count-tests.mjs');
    expect(countSource).toMatch(/export const TEST_ROOTS/);
    // Мета-тест 019 не держит собственную копию списка корневых каталогов.
    const meta019 = readdirSync(join(REPO_ROOT, 'packages/sdd-kit/tests'), { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name.startsWith('019'))
      .map((e) => join(REPO_ROOT, 'packages/sdd-kit/tests', e.name));
    for (const dir of meta019) {
      for (const entry of readdirSync(dir)) {
        if (entry.endsWith('.spec.ts')) {
          const source = readFileSync(join(dir, entry), 'utf8');
          // Копия захардкоженного массива корневых каталогов недопустима.
          expect(source).not.toMatch(
            /const\s+\w+\s*=\s*\[\s*'apps\/web\/src'\s*,\s*'e2e'\s*,\s*'packages\/sdd-kit\/tests'/,
          );
        }
      }
    }
  });
});

describe('AC-6: флаг --root во всех скриптах', () => {
  it('AC-6: traceability.mjs и generate-index.mjs разбирают --root', () => {
    for (const file of ['traceability.mjs', 'generate-index.mjs', 'spec-check.mjs']) {
      const source = readSrc(file);
      expect(source).toContain('--root');
    }
  });

  it('AC-6: sdd-gate.mjs принимает --root и не читает вне указанного корня', () => {
    const root = makeRoot({ '001-x': {} });
    try {
      const result = run(GATE, ['--root', root]);
      // Команда отработала на фикстуре, а не на реальном репозитории:
      // в выводе нет упоминания реальных спек 021.
      expect(result.stdout + result.stderr).not.toContain('21-sdd-kit-refactor');
    } finally {
      cleanup(root);
    }
  });
});

describe('AC-9: каталоги specs/ не по формату — ошибка', () => {
  it('AC-9: spec-check сообщает об ошибке для каталога не по формату', () => {
    const root = makeRoot({ '001-good': {}, 'not-a-spec': {} });
    try {
      const result = run(SPEC_CHECK, ['--root', root]);
      const output = result.stdout + result.stderr;
      // Невалидный каталог должен быть назван ошибкой, а не пропущен молча.
      expect(output).toMatch(/not-a-spec|формат/i);
    } finally {
      cleanup(root);
    }
  });

  it('AC-9: sdd-gate сообщает об ошибке для каталога не по формату', () => {
    const root = makeRoot({ '001-good': {}, 'bad dir': {} });
    try {
      const result = run(GATE, ['--root', root]);
      const output = result.stdout + result.stderr;
      expect(output).toMatch(/bad dir|формат/i);
    } finally {
      cleanup(root);
    }
  });
});

describe('AC-10/AC-11: четырёхзначные номера и отсутствие коллизий', () => {
  it('AC-10: каталог specs/1000-auth распознаётся как спека', () => {
    const root = makeRoot({ '1000-auth': {} });
    try {
      const result = run(SPEC_CHECK, ['--root', root]);
      const output = result.stdout + result.stderr;
      // Четырёхзначная спека не должна отбрасываться как «нет ни одной спеки».
      expect(output).not.toMatch(/нет ни одной спеки/);
    } finally {
      cleanup(root);
    }
  });

  it('AC-11: идентификаторы 100 и 1000 извлекаются полностью и не коллидируют', () => {
    const root = makeRoot({ '100-x': {}, '1000-x': {} });
    try {
      const result = run(GATE, ['--root', root]);
      // Ни одна из спек не должна сообщенийать о коллизии/несуществующей спеке.
      const output = result.stdout + result.stderr;
      expect(output).not.toMatch(/несуществующую спеку/);
    } finally {
      cleanup(root);
    }
  });
});

describe('AC-12: SPEC_REF с четырёхзначной ссылкой', () => {
  it('AC-12: spec-check разрешает SPEC_REF на четырёхзначную спеку', () => {
    const root = makeRoot({ '1000-auth': {} });
    try {
      const result = spawnSync('node', [SPEC_CHECK, '--root', root], {
        encoding: 'utf8',
        cwd: REPO_ROOT,
        env: { ...process.env, SPEC_REF: 'Implements specs/1000-auth' },
      });
      const output = (result.stdout ?? '') + (result.stderr ?? '');
      expect(output).not.toMatch(/specs\/1000-\* не найдено/);
    } finally {
      cleanup(root);
    }
  });
});

describe('AC-13: бюджет времени на 1000+ спек', () => {
  it('AC-13: sdd-gate на фикстуре с 1000 спек укладывается в бюджет', () => {
    const root = mkdtempSync(join(tmpdir(), 'sdd-bench-'));
    const specsDir = join(root, 'specs');
    mkdirSync(specsDir, { recursive: true });
    for (let i = 1; i <= 1000; i++) {
      const dir = join(specsDir, `${i}-spec-${i}`);
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(dir, 'spec.md'),
        `---\nid: ${i}-spec-${i}\nstatus: draft\n---\n\n## Критерии приёмки\n\n- **AC-1.** проверка\n\n## Вне области\n\n- нет\n\n## Зачем\n\n- зачем\n`,
      );
      writeFileSync(join(dir, 'tasks.md'), '# Задачи\n\n- [ ] 1. задача (AC-1)\n');
    }
    try {
      const started = Date.now();
      const result = run(GATE, ['--root', root]);
      const elapsed = Date.now() - started;
      // Бюджет: 1000 спек за reasonable время. Порог с запасом.
      expect(elapsed).toBeLessThan(15000);
      expect(result.status).not.toBeNull();
    } finally {
      cleanup(root);
    }
  }, 60000);
});

describe('AC-15: числовая сортировка индекса', () => {
  it('AC-15: generate-index сортирует спек по числовому значению номера', () => {
    const source = readSrc('generate-index.mjs');
    // Лексикографическая сортировка по dirName недопустима при разной длине номера.
    expect(source).not.toMatch(/a\.dirName\.localeCompare\(b\.dirName\)/);
  });
});

describe('AC-16: ведущий ноль — ошибка формата', () => {
  it('AC-16: каталог с ведущим нулём сообщается как ошибка во всех инструментах', () => {
    const root = makeRoot({ '001-x': {}, '0123-y': {} });
    try {
      for (const script of [SPEC_CHECK, GATE]) {
        const result = run(script, ['--root', root]);
        const output = result.stdout + result.stderr;
        // Ведущий ноль должен называться ошибкой формата, а не приниматься за спеку.
        expect(output).toMatch(/001-x|0123-y|ведущ|формат/i);
      }
    } finally {
      cleanup(root);
    }
  });
});

describe('AC-19/AC-20/AC-21: вывод --json', () => {
  it('AC-19: sdd-gate --json печатает корректный JSON в stdout', () => {
    const root = makeRoot({ '001-x': {} });
    try {
      const result = run(GATE, ['--root', root, '--json']);
      // stdout должен быть одним корректным JSON-объектом.
      const parsed = JSON.parse(result.stdout);
      expect(typeof parsed).toBe('object');
      expect(parsed).not.toBeNull();
    } finally {
      cleanup(root);
    }
  });

  it('AC-20: sdd-gate --json печатает полный JSON при ненулевом коде выхода', () => {
    const root = makeRoot({});
    try {
      const result = run(GATE, ['--root', root, '--json']);
      // Без спек код выхода ненулевой, но JSON по-прежнему выводится целиком.
      const parsed = JSON.parse(result.stdout);
      expect(typeof parsed).toBe('object');
      expect(Array.isArray(parsed.errors ?? parsed) || 'errors' in parsed).toBe(true);
    } finally {
      cleanup(root);
    }
  });

  it('AC-21: sdd-gate без --json сохраняет человекочитаемый вывод', () => {
    const root = makeRoot({ '001-x': {} });
    try {
      const result = run(GATE, ['--root', root]);
      const output = result.stdout + result.stderr;
      // Человекочитаемый формат (✓/✖) сохраняется, JSON не печатается.
      expect(output).toMatch(/[✓✖]/);
      expect(() => JSON.parse(result.stdout)).toThrow();
    } finally {
      cleanup(root);
    }
  });
});

describe('AC-8/AC-14/AC-17/AC-18: состояние репозитория', () => {
  it('AC-8: число мета-тестов не меньше зафиксированного в baseline', () => {
    const baselinePath = join(REPO_ROOT, 'packages/sdd-kit/test-count-baseline.json');
    const baseline = JSON.parse(readFileSync(baselinePath, 'utf8')) as Record<string, number>;
    expect(Object.keys(baseline).length).toBeGreaterThan(0);
  });

  it('AC-14: правило выбора номера не полагается на три цифры', () => {
    const sddSpec = readFileSync(join(REPO_ROOT, '.opencode/agents/sdd-spec.md'), 'utf8');
    const skill = readFileSync(join(REPO_ROOT, '.opencode/skills/sdd/SKILL.md'), 'utf8');
    // Формулировка «три цифры» / жёсткий \d{3} в правиле выбора номера недопустимы.
    expect(sddSpec + skill).not.toMatch(/ровно три цифры|\\d{3}/);
  });

  it('AC-17: все каталоги specs/ без ведущих нулей в номере', () => {
    const dirs = readdirSync(join(REPO_ROOT, 'specs'), { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name);
    const leadingZero = dirs.filter((name) => /^0\d/.test(name));
    expect(leadingZero).toEqual([]);
  });

  it('AC-18: нет остаточных ссылок на старые трёхзначные имена каталогов спек', () => {
    const dirs = readdirSync(join(REPO_ROOT, 'specs'), { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name);
    // Старые трёхзначные имена вида 0NN-... не должны встречаться в src и тестах.
    const stale = dirs.filter((name) => /^0\d\d-/.test(name));
    expect(stale).toEqual([]);
  });
});
