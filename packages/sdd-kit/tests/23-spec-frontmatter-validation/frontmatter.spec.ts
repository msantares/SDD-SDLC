// spec: 23-spec-frontmatter-validation
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// @ts-expect-error — .mjs модуль без декларации типов
import { parseFrontMatter } from '../../src/spec-parse.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const SPEC_CHECK = join(REPO_ROOT, 'packages', 'sdd-kit', 'src', 'spec-check.mjs');

interface SpecFixture {
  dirName?: string;
  spec?: string;
  plan?: string;
  tasks?: string;
}

function validSpec(options: { id?: string; heading?: string } = {}): string {
  const id = options.id ?? '9-sample';
  const heading = options.heading ?? '# 9 — Sample';
  return [
    '---',
    `id: ${id}`,
    'title: Sample',
    'status: draft',
    'owner: tester',
    'created: 2026-01-01',
    '---',
    '',
    heading,
    '',
    '## Зачем',
    '',
    'зачем',
    '',
    '## Критерии приёмки',
    '',
    '- **AC-1.** проверка',
    '',
    '## Вне области',
    '',
    '- нет',
    '',
  ].join('\n');
}

function makeRoot(fixture: SpecFixture = {}): string {
  const dirName = fixture.dirName ?? '9-sample';
  const root = mkdtempSync(join(tmpdir(), 'sdd-frontmatter-'));
  const dir = join(root, 'specs', dirName);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'spec.md'), fixture.spec ?? validSpec());
  writeFileSync(join(dir, 'plan.md'), fixture.plan ?? `---\nid: ${dirName}\n---\n\n# План\n`);
  writeFileSync(join(dir, 'tasks.md'), fixture.tasks ?? '# Задачи\n\n- [ ] 1. Задача (AC-1)\n');
  return root;
}

interface RunResult {
  status: number | null;
  output: string;
}

function runSpecCheck(root?: string): RunResult {
  const args = root === undefined ? [SPEC_CHECK] : [SPEC_CHECK, '--root', root];
  const result = spawnSync('node', args, {
    encoding: 'utf8',
    cwd: REPO_ROOT,
    env: { ...process.env, SPEC_REF: '', SPEC_REQUIRED: 'false' },
  });
  return {
    status: result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
}

function withRoot(fixture: SpecFixture, check: (root: string) => void): void {
  const root = makeRoot(fixture);
  try {
    check(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('023 — Валидация frontmatter спек', () => {
  it('AC-1: parseFrontMatter разбирает валидный frontmatter и возвращает null без --- в первой строке', () => {
    const parsed = parseFrontMatter(
      '---\nid: 9-sample\ntitle: Sample\nstatus: draft\nowner: tester\ncreated: 2026-01-01\n---\n\n# 9 — Sample\n',
    );

    expect(parsed).toEqual({
      id: '9-sample',
      title: 'Sample',
      status: 'draft',
      owner: 'tester',
      created: '2026-01-01',
    });
    expect(parseFrontMatter('// spec: 9-sample\n---\nid: 9-sample\n---\n')).toBeNull();
    expect(parseFrontMatter('---\nid: 9-sample\n')).toBeNull();
  });

  it('AC-1: spec.md без frontmatter — ошибка с путём файла и ненулевой код', () => {
    withRoot(
      {
        spec: '// spec: 9-sample\n---\nid: 9-sample\nstatus: draft\n---\n\n# 9 — Sample\n\n## Зачем\n\nзачем\n\n## Критерии приёмки\n\n- **AC-1.** проверка\n\n## Вне области\n\n- нет\n',
      },
      (root) => {
        const result = runSpecCheck(root);

        expect(result.status).toBeGreaterThan(0);
        expect(result.output).toContain('specs/9-sample/spec.md');
        expect(result.output).toMatch(/frontmatter/i);
      },
    );
  });

  it('AC-2: обязательные поля frontmatter — ошибка с именем поля и путём файла', () => {
    withRoot({ spec: validSpec().replace('owner: tester\n', '') }, (root) => {
      const result = runSpecCheck(root);

      expect(result.status).toBeGreaterThan(0);
      expect(result.output).toContain('specs/9-sample/spec.md');
      expect(result.output).toContain('owner');
    });
  });

  it('AC-2: валидная спека проходит spec:check без ошибок', () => {
    withRoot({}, (root) => {
      const result = runSpecCheck(root);

      expect(result.status).toBe(0);
    });
  });

  it('AC-3: id обязан точно совпадать с именем каталога в spec.md, plan.md и tasks.md', () => {
    const dirName = '10-sample';
    const heading = '# 10 — Sample';
    const cases: [string, SpecFixture][] = [
      ['spec.md', { dirName, spec: validSpec({ id: '010', heading }) }],
      [
        'plan.md',
        {
          dirName,
          spec: validSpec({ id: dirName, heading }),
          plan: '---\nid: 010\n---\n\n# План\n',
        },
      ],
      [
        'tasks.md',
        {
          dirName,
          spec: validSpec({ id: dirName, heading }),
          tasks: '---\nid: 010\n---\n\n# Задачи\n\n- [ ] 1. Задача (AC-1)\n',
        },
      ],
    ];

    for (const [file, fixture] of cases) {
      withRoot(fixture, (root) => {
        const result = runSpecCheck(root);

        expect(result.status, file).toBeGreaterThan(0);
        expect(result.output, file).toContain('id');
        expect(result.output, file).toContain(dirName);
      });
    }
  });

  it('AC-4: номер в заголовке обязан совпадать с номером каталога', () => {
    withRoot({ spec: validSpec({ heading: '# 1 — Sample' }) }, (root) => {
      const result = runSpecCheck(root);

      expect(result.status).toBeGreaterThan(0);
      expect(result.output).toMatch(/заголов/i);
    });
  });

  it('AC-4: заголовок без номера — ошибка', () => {
    withRoot({ spec: validSpec({ heading: '# Sample' }) }, (root) => {
      const result = runSpecCheck(root);

      expect(result.status).toBeGreaterThan(0);
      expect(result.output).toMatch(/заголов/i);
    });
  });

  it('AC-8: проверка реального репозитория зелёная', () => {
    const result = runSpecCheck();

    expect(result.status).toBe(0);
  });
});
