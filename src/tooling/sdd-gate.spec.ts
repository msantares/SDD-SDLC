// spec: 002
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { cwd, execPath } from 'node:process';

const gatePath = resolve(cwd(), 'scripts', 'sdd-gate.mjs');

interface Fixture {
  readonly dir: string;
  readonly status: string;
  readonly spec: string;
  readonly tasks: string;
}

const roots: string[] = [];

function specFile(fixture: Fixture): string {
  return [
    '---',
    `id: ${fixture.dir.slice(0, 3)}`,
    `status: ${fixture.status}`,
    '---',
    '',
    '# Fixture',
    '',
    '## Критерии приёмки',
    '',
    fixture.spec,
    '',
  ].join('\n');
}

function tasksFile(fixture: Fixture): string {
  return [
    '---',
    `id: ${fixture.dir.slice(0, 3)}`,
    `status: ${fixture.status}`,
    '---',
    '',
    '# Задачи',
    '',
    fixture.tasks,
    '',
  ].join('\n');
}

function createRoot(fixtures: readonly Fixture[]): string {
  const root = mkdtempSync(join(tmpdir(), 'sdd-gate-'));
  roots.push(root);

  for (const fixture of fixtures) {
    const dir = join(root, 'specs', fixture.dir);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'spec.md'), specFile(fixture));
    writeFileSync(join(dir, 'tasks.md'), tasksFile(fixture));
  }

  return root;
}

function runGate(root?: string): { status: number | null; stdout: string; stderr: string } {
  const args = root === undefined ? [gatePath] : [gatePath, '--root', root];
  const result = spawnSync(execPath, args, { encoding: 'utf8' });

  return {
    status: result.status,
    stdout: String(result.stdout ?? ''),
    stderr: String(result.stderr ?? ''),
  };
}

function writeFiles(root: string, files: Readonly<Record<string, string>>): void {
  for (const [relative, content] of Object.entries(files)) {
    const file = join(root, relative);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}

function agentFile(permissionLines: readonly string[]): string {
  return [
    '---',
    'description: Fixture agent',
    'permissions:',
    ...permissionLines,
    '---',
    '',
    '# Fixture',
    '',
  ].join('\n');
}

function commandFile(body: readonly string[]): string {
  return ['---', 'description: Fixture command', '---', '', ...body, ''].join('\n');
}

const DENY_EDIT_ALL = ['  - action: edit', "    resource: '*'", '    effect: deny'];

const IMPL_RULES = [
  ...DENY_EDIT_ALL,
  '  - action: edit',
  "    resource: 'scripts/**'",
  '    effect: allow',
  '  - action: edit',
  "    resource: 'package.json'",
  '    effect: allow',
  '  - action: edit',
  "    resource: '.opencode/commands/**'",
  '    effect: allow',
  '  - action: edit',
  "    resource: '.opencode/skills/**'",
  '    effect: allow',
  '  - action: edit',
  "    resource: 'AGENTS.md'",
  '    effect: allow',
  '  - action: shell',
  "    resource: 'node scripts/sdd-gate.mjs*'",
  '    effect: allow',
  '  - action: shell',
  "    resource: 'npm run sdd:gate'",
  '    effect: allow',
  '  - action: shell',
  "    resource: 'npm run spec:check'",
  '    effect: allow',
];

const SPEC_RULES = [
  ...DENY_EDIT_ALL,
  '  - action: edit',
  "    resource: 'specs/**'",
  '    effect: allow',
];

const SKILL_LINK = 'Ссылка: `.opencode/skills/sdd/SKILL.md`';

const VALID_COMMANDS: Readonly<Record<string, string>> = {
  'sdd.md': commandFile(['Запусти конвейер для `$ARGUMENTS`.', '', SKILL_LINK]),
  'verify.md': commandFile(['Прогони `npm run verify`.', '', SKILL_LINK]),
  'review.md': commandFile(['Проверь дифф для `$1`.', '', SKILL_LINK]),
  'spec-check.md': commandFile(['Прогони `npm run spec:check`.', '', SKILL_LINK]),
};

const VALID_SKILL = [
  '---',
  'name: sdd',
  'description: Fixture skill',
  '---',
  '',
  '## Инварианты',
  '',
  '- Сначала спека, потом код, иначе реализация не начинается.',
  '',
  '## Definition of Done',
  '',
  '- Проверки зелёные.',
  '',
  '## Порядок конвейера',
  '',
  '- Одна задача.',
  '',
  '## Шаблон спеки',
  '',
  '- Три файла.',
  '',
  '## Готовность задачи',
  '',
  '- Критерий выполнен.',
  '',
].join('\n');

function validStructure(): Record<string, string> {
  const structure: Record<string, string> = {
    '.opencode/agents/sdd-impl.md': agentFile(IMPL_RULES),
    '.opencode/agents/sdd-test.md': agentFile(DENY_EDIT_ALL),
    '.opencode/agents/sdd-orchestrator.md': agentFile(DENY_EDIT_ALL),
    '.opencode/agents/sdd-spec.md': agentFile(SPEC_RULES),
    '.opencode/skills/sdd/SKILL.md': VALID_SKILL,
  };
  for (const [name, content] of Object.entries(VALID_COMMANDS)) {
    structure[`.opencode/commands/${name}`] = content;
  }
  return structure;
}

function createStructuredRoot(overrides: Readonly<Record<string, string>> = {}): string {
  const root = createRoot([
    {
      dir: '001-fixture',
      status: 'approved',
      spec: '- **AC-1.** Дано что-то.',
      tasks: '- [ ] 1. Только AC-1',
    },
  ]);
  writeFiles(root, { ...validStructure(), ...overrides });
  return root;
}

describe('sdd-gate', () => {
  afterEach(() => {
    for (const root of roots.splice(0)) {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-1: fails when a checked task follows an unchecked one', () => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status: 'approved',
        spec: '- **AC-1.** Дано что-то.',
        tasks: '- [ ] 1. Первая AC-1\n- [x] 2. Вторая AC-1',
      },
    ]);

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('задача 2');
  });

  it('AC-1: accepts a checked prefix followed by unchecked tasks', () => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status: 'approved',
        spec: '- **AC-1.** Дано что-то.',
        tasks: '- [x] 1. Первая AC-1\n- [ ] 2. Вторая AC-1',
      },
    ]);

    expect(runGate(root).status).toBe(0);
  });

  it('AC-2: fails for status implemented when a task is unchecked', () => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status: 'implemented',
        spec: '- **AC-1.** Дано что-то.',
        tasks: '- [ ] 1. Первая AC-1',
      },
    ]);

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('неотмеченная задача 1');
  });

  it.each(['draft', 'review'])('AC-3: fails for status %s when a task is checked', (status) => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status,
        spec: '- **AC-1.** Дано что-то.',
        tasks: '- [x] 1. Первая AC-1',
      },
    ]);

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`status "${status}"`);
  });

  it('AC-4: fails when an acceptance criterion is not mentioned by any task', () => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status: 'approved',
        spec: '- **AC-1.** Дано что-то.\n- **AC-2.** Дано другое.',
        tasks: '- [ ] 1. Только AC-1',
      },
    ]);

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('AC-2');
  });

  it.each(['AC-2…AC-6', 'AC-2-AC-6'])('AC-4: accepts range %s as coverage', (range) => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status: 'approved',
        spec: [
          '- **AC-1.** Дано что-то.',
          '- **AC-2.** Дано что-то.',
          '- **AC-3.** Дано что-то.',
          '- **AC-4.** Дано что-то.',
          '- **AC-5.** Дано что-то.',
          '- **AC-6.** Дано что-то.',
        ].join('\n'),
        tasks: `- [x] 1. Покрывает AC-1\n- [x] 2. Покрывает ${range}`,
      },
    ]);

    expect(runGate(root).status).toBe(0);
  });

  it('AC-4: skips the specs/000-template directory', () => {
    const root = createRoot([
      {
        dir: '000-template',
        status: 'draft',
        spec: '- **AC-9.** Дано шаблон.',
        tasks: '- [ ] 1. Шаблонная задача',
      },
      {
        dir: '001-fixture',
        status: 'approved',
        spec: '- **AC-1.** Дано что-то.',
        tasks: '- [ ] 1. Только AC-1',
      },
    ]);

    expect(runGate(root).status).toBe(0);
  });

  it('AC-5: fails when the sdd:gate script is missing', () => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status: 'approved',
        spec: '- **AC-1.** Дано что-то.',
        tasks: '- [ ] 1. Только AC-1',
      },
    ]);
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({ scripts: { verify: 'npm run spec:check && npm run sdd:gate' } }),
    );

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('package.json');
    expect(result.stderr).toContain('sdd:gate');
  });

  it('AC-5: fails when verify does not run sdd:gate right after spec:check', () => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status: 'approved',
        spec: '- **AC-1.** Дано что-то.',
        tasks: '- [ ] 1. Только AC-1',
      },
    ]);
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        scripts: {
          'sdd:gate': 'node scripts/sdd-gate.mjs',
          verify: 'npm run sdd:gate && npm run spec:check',
        },
      }),
    );

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('не сразу после');
  });

  it('AC-5: accepts a valid package.json structure', () => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status: 'approved',
        spec: '- **AC-1.** Дано что-то.',
        tasks: '- [ ] 1. Только AC-1',
      },
    ]);
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        scripts: {
          'spec:check': 'node scripts/spec-check.mjs',
          'sdd:gate': 'node scripts/sdd-gate.mjs',
          verify: 'npm run spec:check && npm run sdd:gate && npm run lint',
        },
      }),
    );

    expect(runGate(root).status).toBe(0);
  });

  it('AC-5: skips package.json checks when the file is absent', () => {
    const root = createRoot([
      {
        dir: '001-fixture',
        status: 'approved',
        spec: '- **AC-1.** Дано что-то.',
        tasks: '- [ ] 1. Только AC-1',
      },
    ]);

    expect(runGate(root).status).toBe(0);
  });

  it('AC-6: accepts a valid project structure', () => {
    expect(runGate(createStructuredRoot()).status).toBe(0);
  });

  it('AC-6: accepts a command body with exactly 10 lines', () => {
    const body = Array.from({ length: 9 }, (_, index) => `Строка ${index + 1}.`);
    body.push(SKILL_LINK);
    const root = createStructuredRoot({
      '.opencode/commands/verify.md': commandFile(body),
    });

    expect(runGate(root).status).toBe(0);
  });

  it.each(['sdd-impl.md', 'sdd-test.md', 'sdd-orchestrator.md'])(
    'AC-6: fails when %s has no deny-all edit rule',
    (name) => {
      const permissionLines =
        name === 'sdd-impl.md'
          ? IMPL_RULES.slice(DENY_EDIT_ALL.length)
          : ['  - action: edit', "    resource: 'e2e/**'", '    effect: allow'];
      const root = createStructuredRoot({
        [`.opencode/agents/${name}`]: agentFile(permissionLines),
      });

      const result = runGate(root);

      expect(result.status).toBe(1);
      expect(result.stderr).toContain(name);
      expect(result.stderr).toContain('deny');
    },
  );

  it('AC-7: fails when a non-spec agent may edit specs', () => {
    const root = createStructuredRoot({
      '.opencode/agents/sdd-test.md': agentFile([...DENY_EDIT_ALL, ...SPEC_RULES.slice(3)]),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('specs/**');
  });

  it('AC-15: fails when sdd-impl lacks a required permission', () => {
    const permissionLines = IMPL_RULES.filter((line) => line !== "    resource: 'AGENTS.md'");
    const root = createStructuredRoot({
      '.opencode/agents/sdd-impl.md': agentFile(permissionLines),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('AGENTS.md');
  });

  it('AC-8: fails when sdd-impl may edit agents or specs', () => {
    const permissionLines = [
      ...IMPL_RULES,
      '  - action: edit',
      "    resource: '.opencode/agents/**'",
      '    effect: allow',
    ];
    const root = createStructuredRoot({
      '.opencode/agents/sdd-impl.md': agentFile(permissionLines),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('недопустимый edit allow');
  });

  it('AC-9: fails when an old command file is present', () => {
    const root = createStructuredRoot({
      '.opencode/commands/task-next.md': commandFile(['Старое.', '', SKILL_LINK]),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('команд должно быть ровно 4');
  });

  it('AC-10: fails when a command body is longer than 10 lines', () => {
    const longBody = Array.from({ length: 11 }, (_, index) => `Строка ${index + 1}.`);
    longBody.push(SKILL_LINK);
    const root = createStructuredRoot({
      '.opencode/commands/verify.md': commandFile(longBody),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('длиннее 10 строк');
  });

  it('AC-13: fails when a command contains a numbered algorithm', () => {
    const root = createStructuredRoot({
      '.opencode/commands/verify.md': commandFile([
        '1. Первый',
        '2. Второй',
        '3. Третий',
        '',
        SKILL_LINK,
      ]),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('нумерованный алгоритм');
  });

  it('AC-11: fails when a command has no SKILL.md reference', () => {
    const root = createStructuredRoot({
      '.opencode/commands/spec-check.md': commandFile(['Прогони `npm run spec:check`.']),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('нет ссылки');
  });

  it('AC-11: fails when a command duplicates a regulation line', () => {
    const root = createStructuredRoot({
      '.opencode/commands/verify.md': commandFile([
        '- Сначала спека, потом код, иначе реализация не начинается.',
        '',
        SKILL_LINK,
      ]),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('дублирует регламент');
  });

  it('AC-12: fails when SKILL.md lacks a required heading', () => {
    const brokenSkill = VALID_SKILL.replace('## Готовность задачи', '## Другое');
    const root = createStructuredRoot({
      '.opencode/skills/sdd/SKILL.md': brokenSkill,
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Готовность задачи');
  });

  it('AC-12: fails when a command requiring an argument has no $1', () => {
    const root = createStructuredRoot({
      '.opencode/commands/review.md': commandFile(['Проверь дифф.', '', SKILL_LINK]),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('$1');
  });

  it('AC-12: fails when a SKILL.md heading has an empty body', () => {
    const emptySkill = VALID_SKILL.replace('- Критерий выполнен.', '');
    const root = createStructuredRoot({
      '.opencode/skills/sdd/SKILL.md': emptySkill,
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('пустое тело');
  });

  it('AC-14: fails when an agent references a foreign SKILL.md', () => {
    const agentWithForeignLink = [
      '---',
      'description: Fixture agent',
      'permissions:',
      ...DENY_EDIT_ALL,
      '---',
      '',
      'См. `.agents/skills/gitlab-cli/SKILL.md`.',
      '',
    ].join('\n');
    const root = createStructuredRoot({
      '.opencode/agents/sdd-test.md': agentWithForeignLink,
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('должна вести');
  });

  it('AC-14: accepts an agent that references the regulation by full path', () => {
    const agentWithLink = [
      '---',
      'description: Fixture agent',
      'permissions:',
      ...DENY_EDIT_ALL,
      '---',
      '',
      'См. `.opencode/skills/sdd/SKILL.md`.',
      '',
    ].join('\n');
    const root = createStructuredRoot({
      '.opencode/agents/sdd-test.md': agentWithLink,
    });

    expect(runGate(root).status).toBe(0);
  });

  it('passes on the current repository', () => {
    const result = runGate();

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('✓ sdd-gate');
  });
});
