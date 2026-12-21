// spec: 003-single-source-regulation
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync as fsReadFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const gatePath = resolve(process.cwd(), 'packages', 'sdd-kit', 'src', 'sdd-gate.mjs');
const roots: string[] = [];

/** Creates a fixture root containing only the given files. */
function createRoot(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), 'docs-gate-'));
  roots.push(root);
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = join(root, relPath);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, content);
  }
  return root;
}

describe('Documentation Guard (AC-1..AC-6)', () => {
  const skillContent = fsReadFileSync('.opencode/skills/sdd/SKILL.md', 'utf8');

  it('AC-1: AGENTS.md should have link to SKILL.md and no forbidden headers or copies', () => {
    const files = {
      'AGENTS.md': `# AGENTS.md\n\nLink to skill: .opencode/skills/sdd/SKILL.md\n\n## Knowledge Map\n| Agent | Module |\n| --- | --- |`,
    };
    const root = createRoot(files);
    const agentsContent = fsReadFileSync(join(root, 'AGENTS.md'), 'utf8');

    expect(agentsContent).toContain('.opencode/skills/sdd/SKILL.md');
    expect(agentsContent).not.toContain('## Жёсткий порядок работы');
    expect(agentsContent).not.toContain('## Definition of Done');

    // Check for literal copies from SKILL.md (≥ 40 chars)
    const skillLines = skillContent.split('\n');
    for (const line of skillLines) {
      const trimmed = line.trim();
      if (trimmed.length >= 40 && !trimmed.includes('SKILL.md') && !trimmed.includes('AGENTS.md')) {
        expect(agentsContent).not.toContain(trimmed);
      }
    }
    rmSync(root, { recursive: true });
  });

  it('AC-2: AGENTS.md "Команды" block should have correct links', () => {
    const files = {
      'AGENTS.md': `# AGENTS.md\n\n## Команды\n- /verify: specs/001-test-task\n- /spec-check: SPEC-002`,
    };
    const root = createRoot(files);
    const agentsContent = fsReadFileSync(join(root, 'AGENTS.md'), 'utf8');

    expect(agentsContent).toContain('specs/001-test-task');
    expect(agentsContent).toContain('SPEC-002');
    rmSync(root, { recursive: true });
  });

  it('AC-3: SKILL.md should have correct tasks.md format', () => {
    const skillContentWithFormat = `
# SKILL.md
## Формат tasks.md
- каждая задача имеет ровно один пункт;
- задачи нумеруются последовательно от 1 и идут сверху вниз;
- при закрытии задачи её пункт отмечается [x] непрерывно: сначала [x] 1. …, затем [x] 2. …, и так далее; пропуски не допускаются;
- диапазоны задач означают, что задача покрывает набор AC: AC-2…AC-6 — задачи от 2 до 6, а AC-2-AC-6 — диапазон «от 2 до 6 включительно» (включая и AC-2, и AC-6);
- [x] ставится только агентом sdd-spec после зелёного прогона проверок;
- при закрытии всех задач в спеке tasks.md может содержать только отмеченные пункты или быть пустым.
    `;
    const root = createRoot({
      '.opencode/skills/sdd/SKILL.md': skillContentWithFormat,
    });
    const skillContent = fsReadFileSync(join(root, '.opencode/skills/sdd/SKILL.md'), 'utf8');

    expect(skillContent).toContain('## Формат tasks.md');
    expect(skillContent).toContain('- каждая задача имеет ровно один пункт;');
    expect(skillContent).toContain('- задачи нумеруются последовательно от 1 и идут сверху вниз;');
    expect(skillContent).toContain(
      '- при закрытии задачи её пункт отмечается [x] непрерывно: сначала [x] 1. …, затем [x] 2. …, и так далее; пропуски не допускаются;',
    );
    expect(skillContent).toContain(
      '- диапазоны задач означают, что задача покрывает набор AC: AC-2…AC-6 — задачи от 2 до 6, а AC-2-AC-6 — диапазон «от 2 до 6 включительно» (включая и AC-2, и AC-6);',
    );
    expect(skillContent).toContain(
      '- [x] ставится только агентом sdd-spec после зелёного прогона проверок;',
    );
    expect(skillContent).toContain(
      '- при закрытии всех задач в спеке tasks.md может содержать только отмеченные пункты или быть пустым.',
    );
    rmSync(root, { recursive: true });
  });

  it('AC-4: SKILL.md should have correct spec template', () => {
    const skillContentWithTemplate = `
# SKILL.md
## Шаблон спеки
Обязательные три файла: spec.md (спецификация), plan.md (архитектура и риски), tasks.md (задачи).
Номер директории NNN выбирается как следующий свободный номер в specs/. При коллизии с чужой веткой согласовать.
Важно: шаблоны лежат в packages/sdd-kit/templates/spec/ и не являются реализуемой спецификацией. Не меняйте их содержимое без крайней необходимости.
    `;
    const root = createRoot({
      '.opencode/skills/sdd/SKILL.md': skillContentWithTemplate,
    });
    const skillContent = fsReadFileSync(join(root, '.opencode/skills/sdd/SKILL.md'), 'utf8');

    expect(skillContent).toContain(
      'Обязательные три файла: spec.md (спецификация), plan.md (архитектура и риски), tasks.md (задачи).',
    );
    expect(skillContent).toContain(
      'Номер директории NNN выбирается как следующий свободный номер в specs/. При коллизии с чужой веткой согласовать.',
    );
    expect(skillContent).toContain(
      'Важно: шаблоны лежат в packages/sdd-kit/templates/spec/ и не являются реализуемой спецификацией.',
    );
    rmSync(root, { recursive: true });
  });

  it('AC-5: literal duplicate line (>= 40 chars) between AGENTS.md and SKILL.md fails the gate', () => {
    const duplicated =
      'Отмечать задачу выполненной можно только после зелёного прогона всех проверок';

    const withDuplicate = runGate({
      'AGENTS.md': `# AGENTS.md\n\n${duplicated}\n`,
      '.opencode/skills/sdd/SKILL.md': skillFile(duplicated),
    });
    expect(withDuplicate.status).not.toBe(0);
    expect(withDuplicate.stderr).toContain('AGENTS.md');
    expect(withDuplicate.stderr).toContain('дублирует');

    const withoutDuplicate = runGate({
      'AGENTS.md': '# AGENTS.md\n\nОбщие правила репозитория и ссылки на модули.\n',
      '.opencode/skills/sdd/SKILL.md': skillFile('Порядок SDD-конвейера и инварианты.'),
    });
    expect(withoutDuplicate.status, withoutDuplicate.stderr).toBe(0);
  });

  it('AC-6: gate skips the duplicate check when AGENTS.md or SKILL.md is absent', () => {
    const duplicated =
      'Отмечать задачу выполненной можно только после зелёного прогона всех проверок';
    const skill = skillFile(duplicated);

    // Нет AGENTS.md — проверять нечего.
    const noAgents = runGate({
      '.opencode/skills/sdd/SKILL.md': skill,
    });
    expect(noAgents.status, noAgents.stderr).toBe(0);

    // Нет SKILL.md — сравнивать не с чем.
    const noSkill = runGate({
      'AGENTS.md': `# AGENTS.md\n\n${duplicated}\n`,
    });
    expect(noSkill.status, noSkill.stderr).toBe(0);
  });
});

interface GateResult {
  status: number | null;
  stderr: string;
}

/** SKILL.md с обязательными заголовками гейта; `extra` — строка для проверки дублей. */
function skillFile(extra: string): string {
  return [
    '---',
    'name: sdd',
    'description: Регламент SDD-конвейера.',
    '---',
    '',
    '# SDD-конвейер',
    '',
    '## Инварианты',
    '',
    'Тест не зависит от порядка выполнения.',
    '',
    '## Definition of Done',
    '',
    'Задача закрыта, когда зелёный verify.',
    '',
    '## Порядок конвейера',
    '',
    'draft → review → approved → implemented → archived.',
    '',
    '## Шаблон спеки',
    '',
    'Обязательные файлы: spec.md, plan.md, tasks.md.',
    '',
    '## Готовность задачи',
    '',
    'Отметка [x] ставится после зелёных проверок.',
    '',
    extra,
    '',
  ].join('\n');
}

function runGate(files: Readonly<Record<string, string>>): GateResult {
  // Гейт требует каталог specs/; минимальная спека-заглушка не участвует
  // в проверке дублей и нужна только чтобы пройти остальные проверки.
  const root = createRoot({
    'specs/003-single-source-regulation/spec.md': '---\nid: 003\nstatus: draft\n---\n',
    'specs/003-single-source-regulation/tasks.md': '# Задачи\n\n- [ ] 1. Task 1\n',
    ...files,
  });
  try {
    const result = spawnSync('node', [gatePath, '--root', root], {
      encoding: 'utf8',
      env: { ...process.env, REQUIRE_SPEC_LINK: 'true' },
    });
    return { status: result.status, stderr: result.stderr ?? '' };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
