// spec: 24-tdd-red-phase-evidence
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// @ts-expect-error — .mjs модуль без декларации типов
import { checkRedPhaseEvidence } from '../../src/sdd-gate.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const TEST_FILE = 'packages/sdd-kit/tests/24-sample/sample.spec.ts';

interface Fixture {
  dirName?: string;
  number?: string;
  tasks?: string;
  artifact?: Record<string, unknown> | null;
}

function specMd(dirName: string, number: string): string {
  return [
    '---',
    `id: ${dirName}`,
    'title: Sample',
    'status: implemented',
    'owner: tester',
    'created: 2026-01-01',
    '---',
    '',
    `# ${number} — Sample`,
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

function validArtifact(dirName: string): Record<string, unknown> {
  return {
    spec: dirName,
    task: 1,
    tests: [TEST_FILE],
    exitCode: 1,
    at: '2026-12-23T10:00:00Z',
  };
}

function makeRoot(fixture: Fixture = {}): { root: string; dirName: string } {
  const dirName = fixture.dirName ?? '24-sample';
  const number = fixture.number ?? '24';
  const root = mkdtempSync(join(tmpdir(), 'sdd-red-phase-'));
  const specDir = join(root, 'specs', dirName);
  mkdirSync(specDir, { recursive: true });
  writeFileSync(join(specDir, 'spec.md'), specMd(dirName, number));
  writeFileSync(join(specDir, 'plan.md'), `---\nid: ${dirName}\n---\n\n# План\n`);
  writeFileSync(
    join(specDir, 'tasks.md'),
    fixture.tasks ?? `---\nid: ${dirName}\n---\n\n# Задачи\n\n- [x] 1. Задача (AC-1)\n`,
  );

  const testFile = join(root, TEST_FILE);
  mkdirSync(dirname(testFile), { recursive: true });
  writeFileSync(testFile, "it('AC-1: works', () => { expect(value).toBe(1); });\n");

  const artifact = fixture.artifact === undefined ? validArtifact(dirName) : fixture.artifact;
  if (artifact !== null) {
    const redPhaseDir = join(root, 'reports', 'red-phase');
    mkdirSync(redPhaseDir, { recursive: true });
    writeFileSync(
      join(redPhaseDir, `${dirName}-task-1.json`),
      `${JSON.stringify(artifact, null, 2)}\n`,
    );
  }
  return { root, dirName };
}

async function errorsFor(fixture: Fixture = {}): Promise<string[]> {
  const { root, dirName } = makeRoot(fixture);
  try {
    return await checkRedPhaseEvidence(root, [dirName]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('024 — Артефакты red-фазы', () => {
  it('AC-1: каталог reports/red-phase/ не игнорируется git', () => {
    const gitignore = readFileSync(join(REPO_ROOT, '.gitignore'), 'utf8');

    expect(gitignore).toMatch(/^!\/reports\/red-phase\/?\s*$/m);
  });

  it('AC-2: валидный артефакт не даёт ошибок', async () => {
    expect(await errorsFor()).toEqual([]);
  });

  it('AC-2: отсутствие файла артефакта — ошибка', async () => {
    const errors = await errorsFor({ artifact: null });

    expect(errors.join('\n')).toContain('red-phase');
  });

  it('AC-2: exitCode 0 — ошибка', async () => {
    const errors = await errorsFor({
      artifact: { ...validArtifact('24-sample'), exitCode: 0 },
    });

    expect(errors.join('\n')).toContain('exitCode');
  });

  it('AC-2: пустой массив tests — ошибка', async () => {
    const errors = await errorsFor({ artifact: { ...validArtifact('24-sample'), tests: [] } });

    expect(errors.join('\n')).toContain('tests');
  });

  it('AC-2: несуществующий путь в tests — ошибка', async () => {
    const errors = await errorsFor({
      artifact: { ...validArtifact('24-sample'), tests: ['no/such/file.spec.ts'] },
    });

    expect(errors.join('\n')).toContain('no/such/file.spec.ts');
  });

  it('AC-2: несовпадение spec — ошибка', async () => {
    const errors = await errorsFor({
      artifact: { ...validArtifact('24-sample'), spec: '25-other' },
    });

    expect(errors.join('\n')).toContain('spec');
  });

  it('AC-2: несовпадение task — ошибка', async () => {
    const errors = await errorsFor({ artifact: { ...validArtifact('24-sample'), task: 2 } });

    expect(errors.join('\n')).toContain('task');
  });

  it('AC-3: для задачи [x] спеки 24 нужен артефакт', async () => {
    const errors = await errorsFor({ artifact: null });

    expect(errors.join('\n')).toContain('24-sample-task-1.json');
  });

  it('AC-3: для спеки 23 с отмеченной задачей артефакт не требуется', async () => {
    const errors = await errorsFor({ dirName: '23-sample', number: '23', artifact: null });

    expect(errors).toEqual([]);
  });

  it('AC-3: для неотмеченной задачи спеки 24 артефакт не требуется', async () => {
    const errors = await errorsFor({
      artifact: null,
      tasks: '---\nid: 24-sample\n---\n\n# Задачи\n\n- [ ] 1. Задача (AC-1)\n',
    });

    expect(errors).toEqual([]);
  });
});
