// spec: 25-agent-prompt-single-source
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// @ts-expect-error — .mjs модуль без декларации типов
import { checkLiteralDuplicates } from '../../src/sdd-gate.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

/**
 * Порог бюджета инструкций в символах (спека 25, AC-3): фактический объём
 * 14 файлов инструкций после зачистки дублей. Повышение порога — только вместе
 * с правкой промптов в той же задаче. 56414 → 56719: ссылка на guard-модуль в
 * `docs/rules/dev_tools.md` (спека 26, задача 5).
 */
const INSTRUCTION_BUDGET = 56719;

function read(relPath: string): string {
  return readFileSync(resolve(REPO_ROOT, relPath), 'utf8');
}

function agentFiles(): string[] {
  return readdirSync(resolve(REPO_ROOT, '.opencode', 'agents'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => `.opencode/agents/${name}`);
}

function ruleFiles(): string[] {
  return readdirSync(resolve(REPO_ROOT, 'docs', 'rules'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => `docs/rules/${name}`);
}

function instructionFiles(): string[] {
  return ['AGENTS.md', '.opencode/skills/sdd/SKILL.md', ...agentFiles(), ...ruleFiles()];
}

function normalize(line: string): string {
  return line.trim().replace(/\s+/g, ' ');
}

function skillBodyLines(): Set<string> {
  const skill = read('.opencode/skills/sdd/SKILL.md');
  const body = skill.startsWith('---') ? skill.slice(skill.indexOf('\n---', 3) + 4) : skill;
  return new Set(
    body
      .split(/\r?\n/)
      .map(normalize)
      .filter(
        (line) => line.length >= 40 && !line.includes('SKILL.md') && !line.includes('AGENTS.md'),
      ),
  );
}

function agentBody(relPath: string): string {
  const text = read(relPath);
  return text.startsWith('---') ? text.slice(text.indexOf('\n---', 3) + 4) : text;
}

describe('AC-1: делегирование — ответственность оркестратора', () => {
  it('AC-1: в sdd-impl.md нет раздела «Протокол делегирования задач»', () => {
    const impl = read('.opencode/agents/sdd-impl.md');

    expect(impl).not.toContain('Протокол делегирования задач');
    expect(impl).not.toContain('Атомарность задачи');
    expect(impl).not.toContain('Структура промпта');
  });

  it('AC-1: правила формирования промпта субагента живут в sdd-orchestrator.md', () => {
    const orchestrator = read('.opencode/agents/sdd-orchestrator.md');

    expect(orchestrator).toContain('Протокол делегирования задач');
    expect(orchestrator).toContain('Атомарность задачи');
    expect(orchestrator).toContain('Структура промпта');
    expect(orchestrator).toContain('Минимизация галлюцинаций');
    expect(orchestrator).toContain('Обработка ошибок');
  });
});

describe('AC-2: единственный источник инвариантов — SKILL.md', () => {
  it('AC-2: ни один промпт агента не повторяет дословно строки SKILL.md (≥ 40 символов)', () => {
    const skillLines = skillBodyLines();

    for (const file of agentFiles()) {
      const duplicates = agentBody(file)
        .split(/\r?\n/)
        .map(normalize)
        .filter((line) => line.length >= 40 && skillLines.has(line));

      expect(duplicates, `${file}: ${duplicates.join(' | ')}`).toEqual([]);
    }
  });

  it('AC-2: sdd:gate сообщает о дубле строки SKILL.md в теле промпта агента', async () => {
    const duplicated =
      'Отмечать задачу выполненной можно только после зелёного прогона всех проверок';
    const root = mkdtempSync(join(tmpdir(), 'sdd-duplicate-'));
    try {
      mkdirSync(join(root, '.opencode', 'skills', 'sdd'), { recursive: true });
      mkdirSync(join(root, '.opencode', 'agents'), { recursive: true });
      writeFileSync(join(root, 'AGENTS.md'), '# AGENTS.md\n\nОбщие правила репозитория.\n');
      writeFileSync(
        join(root, '.opencode', 'skills', 'sdd', 'SKILL.md'),
        `---\nname: sdd\ndescription: Регламент.\n---\n\n# SDD\n\n${duplicated}\n`,
      );
      writeFileSync(
        join(root, '.opencode', 'agents', 'sdd-impl.md'),
        `---\ndescription: Реализатор.\n---\n\n# Роль\n\n${duplicated}\n`,
      );

      const errors = await checkLiteralDuplicates(root);
      const text = errors.join('\n');

      expect(text).toContain('sdd-impl.md');
      expect(text).toContain('дублирует');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('AC-3: бюджет инструкций', () => {
  it('AC-3: суммарный объём инструкций не превышает порог', () => {
    const sizes = instructionFiles().map((file) => ({ file, size: read(file).length }));
    const total = sizes.reduce((sum, item) => sum + item.size, 0);
    const largest = sizes
      .sort((a, b) => b.size - a.size)
      .slice(0, 3)
      .map((item) => `${item.file} (${item.size})`)
      .join(', ');

    expect(
      total,
      `объём инструкций ${total} > порога ${INSTRUCTION_BUDGET}; крупнейшие: ${largest}`,
    ).toBeLessThanOrEqual(INSTRUCTION_BUDGET);
  });

  it('AC-3: замер покрывает 14 файлов инструкций', () => {
    const files = instructionFiles();

    expect(files).toContain('AGENTS.md');
    expect(files).toContain('.opencode/skills/sdd/SKILL.md');
    expect(files.length).toBe(14);
  });
});
