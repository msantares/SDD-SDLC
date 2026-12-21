// spec: 002-sdd-guardrails
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { cwd } from 'node:process';

const gatePath = resolve(cwd(), 'packages', 'sdd-kit', 'src', 'sdd-gate.mjs');

function createRoot(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), 'sdd-gate-'));
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = join(root, relPath);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, content);
  }
  return root;
}

interface GateResult {
  status: number | null;
  stderr: string;
  stdout: string;
}

function runGate(files: Record<string, string>): GateResult {
  const root = createRoot(files);
  try {
    const result = spawnSync('node', [gatePath, '--root', root], {
      encoding: 'utf8',
      env: { ...process.env, REQUIRE_SPEC_LINK: 'true' },
    });
    return { status: result.status, stderr: result.stderr ?? '', stdout: result.stdout ?? '' };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const SPEC_DRAFT = `---\nid: 002\nstatus: draft\n---\n`;
const TASKS_OPEN = `# Задачи\n\n- [ ] 1. Task 1\n`;

/** Минимальная спека без критериев приёмки — проходит проверки состояния. */
function baseFiles(): Record<string, string> {
  return {
    'specs/002-sdd-guardrails/spec.md': SPEC_DRAFT,
    'specs/002-sdd-guardrails/tasks.md': TASKS_OPEN,
  };
}

/** Команда: тело ≤ 10 строк, ссылка на регламент, без нумерованного алгоритма. */
function command(name: string, body: string): string {
  return `---\nname: ${name}\n---\n${body}\n`;
}

/** Агент с обязательным `edit: resource "*" effect deny` и dev_tools для проверок. */
function guardedAgent(name: string): string {
  return [
    '---',
    `name: ${name}`,
    'permissions:',
    '  - action: edit',
    "    resource: '*'",
    '    effect: deny',
    '  - action: dev_tools',
    "    resource: 'npm run *'",
    '    effect: allow',
    '  - action: dev_tools',
    "    resource: 'node packages/sdd-kit/src/cloudflare-error-parser.mjs *'",
    '    effect: allow',
    '---',
    '',
  ].join('\n');
}

function commandsFiles(): Record<string, string> {
  const ref = '.opencode/skills/sdd/SKILL.md';
  return {
    '.opencode/commands/sdd.md': command('sdd', `Задача: $1. Регламент: ${ref}`),
    '.opencode/commands/verify.md': command('verify', `Прогнать проверки. Регламент: ${ref}`),
    '.opencode/commands/review.md': command('review', `Ревью задачи $1. Регламент: ${ref}`),
    '.opencode/commands/spec-check.md': command('spec-check', `Проверить спеки. Регламент: ${ref}`),
  };
}

describe('SDD Guardrails (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15, AC-16)', () => {
  it('AC-1: Tasks order [ ] then [x] is error', () => {
    const result = runGate({
      ...baseFiles(),
      'specs/002-sdd-guardrails/tasks.md': `# Задачи\n\n- [ ] 1. Task 1\n- [x] 2. Task 2\n`,
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('задача 2 отмечена');
  });

  it('AC-2: status: implemented and [ ] is error', () => {
    const result = runGate({
      ...baseFiles(),
      'specs/002-sdd-guardrails/spec.md': `---\nid: 002\nstatus: implemented\n---\n`,
      'specs/002-sdd-guardrails/tasks.md': `# Задачи\n\n- [ ] 1. Task 1\n`,
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('status "implemented"');
  });

  it('AC-3: status: draft/review and [x] is error', () => {
    const result = runGate({
      ...baseFiles(),
      'specs/002-sdd-guardrails/tasks.md': `# Задачи\n\n- [x] 1. Task 1\n`,
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('status "draft"');
  });

  it('AC-4: AC coverage in tasks.md', () => {
    const result = runGate({
      ...baseFiles(),
      'specs/002-sdd-guardrails/spec.md': `---\nid: 002\nstatus: draft\n---\n\n## Критерии приёмки\n\n- **AC-1.** Criterion 1\n- **AC-2.** Criterion 2\n`,
      'specs/002-sdd-guardrails/tasks.md': `# Задачи\n\n- [ ] 1. Task 1 (AC-1)\n`,
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('AC-2 не упомянут задачей');
  });

  it('AC-5: package.json scripts and verify order', () => {
    const result = runGate({
      ...baseFiles(),
      'package.json': JSON.stringify(
        {
          name: 'sdd-lab',
          scripts: {
            'sdd:gate': 'node packages/sdd-kit/src/sdd-gate.mjs',
            verify: 'npm run spec:check && npm run lint && npm run sdd:gate',
          },
        },
        null,
        2,
      ),
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('verify');
  });

  it('AC-6: sdd-impl.md frontmatter edit resource * effect deny', () => {
    const result = runGate({
      ...baseFiles(),
      '.opencode/agents/sdd-impl.md': guardedAgent('sdd-impl'),
    });

    // Без edit allow на specs/** у sdd-spec гейт сообщает о нарушении,
    // но про сам sdd-impl ошибки "edit resource * deny" нет.
    expect(result.stderr).not.toContain('нет правила edit: resource "*", effect "deny"');
  });

  it('AC-7: sdd-test.md frontmatter edit resource * effect deny', () => {
    const result = runGate({
      ...baseFiles(),
      '.opencode/agents/sdd-test.md': guardedAgent('sdd-test'),
      '.opencode/agents/sdd-spec.md': guardedAgent('sdd-spec'),
    });

    expect(result.stderr).not.toContain('нет правила edit: resource "*", effect "deny"');
  });

  it('AC-8: sdd-impl/test/orchestrator deny, sdd-spec allow specs/**', () => {
    const specAgent = [
      '---',
      'name: sdd-spec',
      'permissions:',
      '  - action: edit',
      "    resource: '*'",
      '    effect: deny',
      '  - action: edit',
      "    resource: 'specs/**'",
      '    effect: allow',
      '---',
      '',
    ].join('\n');
    const result = runGate({
      ...baseFiles(),
      '.opencode/agents/sdd-impl.md': guardedAgent('sdd-impl'),
      '.opencode/agents/sdd-test.md': guardedAgent('sdd-test'),
      '.opencode/agents/sdd-orchestrator.md': guardedAgent('sdd-orchestrator'),
      '.opencode/agents/sdd-spec.md': specAgent,
    });

    expect(result.status, result.stderr).toBe(0);
  });

  it('AC-9: .opencode/commands/ count and names', () => {
    const result = runGate({ ...baseFiles(), ...commandsFiles() });

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('sdd-gate: спеки в порядке');
  });

  it('AC-10: .opencode/commands/*.md content', () => {
    const result = runGate({ ...baseFiles(), ...commandsFiles() });

    expect(result.status, result.stderr).toBe(0);
  });

  it('AC-11: no duplicates between commands and SKILL.md', () => {
    const result = runGate({
      ...baseFiles(),
      ...commandsFiles(),
      '.opencode/skills/sdd/SKILL.md': [
        '---',
        'name: sdd',
        'description: Регламент SDD',
        '---',
        '',
        '## Инварианты',
        'Текст инвариантов.',
        '## Definition of Done',
        'Текст.',
        '## Порядок конвейера',
        'Текст.',
        '## Шаблон спеки',
        'Текст.',
        '## Готовность задачи',
        'Текст.',
        '',
      ].join('\n'),
    });

    expect(result.status, result.stderr).toBe(0);
  });

  it('AC-12: SKILL.md frontmatter and headers', () => {
    const result = runGate({
      ...baseFiles(),
      '.opencode/skills/sdd/SKILL.md': [
        '---',
        'name: sdd',
        'description: Регламент SDD',
        '---',
        '',
        '## Инварианты',
        'Текст.',
        '## Definition of Done',
        'Текст.',
        '## Порядок конвейера',
        'Текст.',
        '## Шаблон спеки',
        'Текст.',
        '## Готовность задачи',
        'Текст.',
        '',
      ].join('\n'),
    });

    expect(result.status, result.stderr).toBe(0);
  });

  it('AC-13: no algorithm in commands', () => {
    const result = runGate({ ...baseFiles(), ...commandsFiles() });

    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).not.toContain('нумерованный алгоритм');
  });

  it('AC-14: commands have links to SKILL.md or AGENTS.md', () => {
    const result = runGate({ ...baseFiles(), ...commandsFiles() });

    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).not.toContain('нет ссылки на');
  });

  it('AC-15: sdd-impl.md permissions', () => {
    // P1-1: у sdd-impl снова нет allow на packages/sdd-kit/**, package.json,
    // .opencode/commands/**, .opencode/skills/**, AGENTS.md; вместо shell —
    // dev_tools allow на проверки.
    const implAgent = [
      '---',
      'name: sdd-impl',
      'permissions:',
      '  - action: edit',
      "    resource: '*'",
      '    effect: deny',
      '  - action: edit',
      "    resource: 'apps/web/**'",
      '    effect: allow',
      '  - action: dev_tools',
      "    resource: 'npm run *'",
      '    effect: allow',
      '  - action: dev_tools',
      "    resource: 'node packages/sdd-kit/src/cloudflare-error-parser.mjs *'",
      '    effect: allow',
      '---',
      '',
    ].join('\n');
    const result = runGate({
      ...baseFiles(),
      '.opencode/agents/sdd-impl.md': implAgent,
      '.opencode/agents/sdd-spec.md': [
        '---',
        'name: sdd-spec',
        'permissions:',
        '  - action: edit',
        "    resource: '*'",
        '    effect: deny',
        '  - action: edit',
        "    resource: 'specs/**'",
        '    effect: allow',
        '---',
        '',
      ].join('\n'),
    });

    expect(result.status, result.stderr).toBe(0);
  });

  it('AC-16: package.json and tsconfig.spec.json and node:* imports', () => {
    const result = runGate({
      ...baseFiles(),
      'package.json': JSON.stringify(
        {
          name: 'sdd-lab',
          devDependencies: {
            '@types/node': '^22.20.8',
            vitest: '5.1.2',
            typescript: '6.0.3',
          },
          scripts: {
            'spec:check': 'node packages/sdd-kit/src/spec-check.mjs',
            'sdd:gate': 'node packages/sdd-kit/src/sdd-gate.mjs',
            verify: 'npm run spec:check && npm run sdd:gate',
            'test:ci': 'ng test --no-watch --coverage',
          },
        },
        null,
        2,
      ),
      'apps/web/tsconfig.spec.json': JSON.stringify(
        { compilerOptions: { types: ['node'] } },
        null,
        2,
      ),
      'packages/sdd-kit/tests/002-sdd-guardrails/fixture.spec.ts': [
        "import { describe, it, expect } from 'vitest';",
        "import { existsSync } from 'node:fs';",
        '',
        "describe('Test', () => {",
        "  it('should work', () => {",
        "    expect(existsSync('test')).toBe(true);",
        '  });',
        '});',
        '',
      ].join('\n'),
    });

    expect(result.status, result.stderr).toBe(0);
  });
});
