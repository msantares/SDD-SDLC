// spec: 27-agent-context-pipeline
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// @ts-expect-error — .mjs модуль без декларации типов
import { buildBrief } from '../../src/task-brief.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const SCRIPT = resolve(REPO_ROOT, 'packages', 'sdd-kit', 'src', 'task-brief.mjs');

const SPEC_TEXT = [
  '---',
  'id: 99-fixture',
  'title: Фикстура',
  'status: approved',
  'owner: tester',
  'created: 2026-12-24',
  '---',
  '',
  '# 99 — Фикстура',
  '',
  '## Критерии приёмки',
  '',
  '- **AC-1.** Первый критерий приёмки фикстуры.',
  '- **AC-2.** Второй критерий приёмки фикстуры.',
  '- **AC-3.** Третий критерий приёмки фикстуры.',
  '- **AC-4.** Четвёртый критерий приёмки фикстуры.',
  '',
  '## Вне области',
  '',
  '- **Не делать лишнего.** Причина отказа.',
  '- Второй пункт вне области.',
  '',
  '## Открытые вопросы',
  '',
  '- [ ] Вопрос фикстуры.',
  '',
].join('\n');

const TASKS_TEXT = [
  '# Задачи 99',
  '',
  '- [ ] 5. Первая задача фикстуры (AC-1, AC-2)',
  '- [ ] 6. Вторая задача с диапазоном (AC-2…AC-4)',
  '',
].join('\n');

const BASE = {
  specId: '99-fixture',
  specText: SPEC_TEXT,
  planText: '# План\n',
  tasksText: TASKS_TEXT,
};

const SECTIONS = [
  '## Задача',
  '## Критерии приёмки',
  '## Вне области',
  '## Файлы',
  '## Артефакт red-фазы',
  '## Проверки',
];

function section(brief: string, heading: string): string {
  const start = brief.indexOf(heading);
  if (start === -1) {
    return '';
  }
  const rest = brief.slice(start + heading.length);
  const next = rest.search(/\n## /);
  return next === -1 ? rest : rest.slice(0, next);
}

describe('AC-1: buildBrief собирает бриф задачи из данных спеки', () => {
  it('AC-1: buildBrief возвращает шесть разделов в фиксированном порядке', () => {
    const brief = buildBrief({ ...BASE, task: 5, files: ['apps/web/src/app/app.ts'] });
    const positions = SECTIONS.map((heading) => brief.indexOf(heading));

    for (const [index, position] of positions.entries()) {
      expect(position, SECTIONS[index]).toBeGreaterThanOrEqual(0);
    }
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(section(brief, '## Задача')).toContain('Первая задача фикстуры');
    expect(section(brief, '## Задача')).toContain('5.');
    expect(section(brief, '## Файлы')).toContain('apps/web/src/app/app.ts');
    expect(section(brief, '## Артефакт red-фазы')).toContain(
      'reports/red-phase/99-fixture-task-5.json',
    );
    expect(section(brief, '## Проверки')).toContain('npm run verify');
    expect(section(brief, '## Проверки')).toContain('npm run format:check');
  });

  it('AC-1: раздел «Вне области» копируется из spec.md дословно', () => {
    const brief = buildBrief({ ...BASE, task: 5 });
    const body = '- **Не делать лишнего.** Причина отказа.\n- Второй пункт вне области.';

    expect(section(brief, '## Вне области')).toContain(body);
  });

  it('AC-1: набор AC равен упомянутым в задаче — одиночные и диапазон', () => {
    const single = buildBrief({ ...BASE, task: 5 });
    const range = buildBrief({ ...BASE, task: 6 });

    expect(single).toContain('- **AC-1.** Первый критерий приёмки фикстуры.');
    expect(single).toContain('- **AC-2.** Второй критерий приёмки фикстуры.');
    expect(single).not.toContain('**AC-3.**');
    expect(range).toContain('- **AC-2.** Второй критерий приёмки фикстуры.');
    expect(range).toContain('- **AC-3.** Третий критерий приёмки фикстуры.');
    expect(range).toContain('- **AC-4.** Четвёртый критерий приёмки фикстуры.');
    expect(range).not.toContain('**AC-1.**');
  });

  it('AC-1: при пустом files раздел «Файлы» печатает «не заданы»', () => {
    const brief = buildBrief({ ...BASE, task: 5, files: [] });

    expect(section(brief, '## Файлы')).toContain('не заданы');
  });

  it('AC-1: для спеки с номером меньше 24 артефакт red-фазы не требуется', () => {
    const brief = buildBrief({ ...BASE, specId: '5-old', task: 5 });

    expect(section(brief, '## Артефакт red-фазы')).toContain('не требуется');
  });
});

describe('AC-1: CLI task-brief.mjs пишет бриф в reports/briefs/', () => {
  it('AC-1: CLI создаёт reports/briefs/<номер>-task-<N>.md и печатает путь', () => {
    const root = mkdtempSync(join(tmpdir(), 'sdd-brief-'));
    try {
      mkdirSync(join(root, 'specs', '99-fixture'), { recursive: true });
      writeFileSync(join(root, 'specs', '99-fixture', 'spec.md'), SPEC_TEXT);
      writeFileSync(join(root, 'specs', '99-fixture', 'plan.md'), '# План\n');
      writeFileSync(join(root, 'specs', '99-fixture', 'tasks.md'), TASKS_TEXT);

      const result = spawnSync(
        process.execPath,
        [SCRIPT, '--spec', '99-fixture', '--task', '5', '--root', root],
        { encoding: 'utf8' },
      );
      const expected = join(root, 'reports', 'briefs', '99-fixture-task-5.md');

      expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
      expect(existsSync(expected)).toBe(true);
      expect(result.stdout).toContain('reports/briefs/99-fixture-task-5.md');
      expect(readFileSync(expected, 'utf8')).toContain('## Задача');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
