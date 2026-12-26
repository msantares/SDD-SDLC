// spec: 6-agent-handoff
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const AGENTS_DIR = resolve(process.cwd(), '.opencode', 'agents');

function readAgent(name: string): string {
  return readFileSync(resolve(AGENTS_DIR, `${name}.md`), 'utf8');
}

describe('Agent handoff and machine verdict (AC-1..AC-5)', () => {
  it('AC-1: sdd-review report first line is APPROVED or CHANGES_REQUESTED', () => {
    const reviewAgent = readAgent('sdd-review');

    expect(reviewAgent).toContain('APPROVED');
    expect(reviewAgent).toContain('CHANGES_REQUESTED');
    // Токены должны быть описаны как вердикты, а не просто упоминания.
    expect(reviewAgent).toMatch(/первая строка/i);
  });

  it('AC-2: sdd-orchestrator passes path, number, task text and out-of-scope', () => {
    const orchestrator = readAgent('sdd-orchestrator');

    expect(orchestrator).toContain('путь к спеке');
    expect(orchestrator).toContain('номер и текст задачи');
    expect(orchestrator).toContain('«Вне области»');
    // Содержимое файлов не вставляется — передаётся путь.
    expect(orchestrator).toMatch(/Не вставляй в промпт содержимое файлов|путь вместо содержимого/i);
  });

  it('AC-3: sdd-orchestrator suggests /compact or new session', () => {
    const orchestrator = readAgent('sdd-orchestrator');

    expect(orchestrator).toContain('/compact');
    expect(orchestrator).toMatch(/новую сессию|новая сессия/);
  });

  it('AC-4: sdd-impl re-reads file after write', () => {
    // Правило вынесено в единый модуль docs/rules/file-ops.md (спека 27, AC-5):
    // в промпте агента остаётся только ссылка на модуль.
    const fileOps = readFileSync(resolve(process.cwd(), 'docs/rules/file-ops.md'), 'utf8');

    expect(fileOps).toMatch(/перечитай файл|перечитывает файл/);
    expect(fileOps).toMatch(/не усечён/);
  });

  it('AC-5: sdd-spec does not copy types to spec', () => {
    const specAgent = readAgent('sdd-spec');

    expect(specAgent).toMatch(/Не копируй TypeScript-типы|не копирует TypeScript-типы/);
    expect(specAgent).toMatch(/контракт в `plan\.md` описывай словами|описывай контракт словами/);
  });
});
