// spec: 006
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const agentsDir = resolve(process.cwd(), '.opencode', 'agents');

function readAgent(name: string): string {
  return readFileSync(resolve(agentsDir, name), { encoding: 'utf8' });
}

const reviewAgent = readAgent('sdd-review.md');
const orchestratorAgent = readAgent('sdd-orchestrator.md');
const implAgent = readAgent('sdd-impl.md');
const testAgent = readAgent('sdd-test.md');
const specAgent = readAgent('sdd-spec.md');

describe('agent handoff (AC-1)', () => {
  it('AC-1: sdd-review returns APPROVED or CHANGES_REQUESTED', () => {
    expect(reviewAgent).toContain('APPROVED');
    expect(reviewAgent).toContain('CHANGES_REQUESTED');
  });

  it('AC-1: verdict is described as the first line of the report', () => {
    expect(reviewAgent).toMatch(/Первая строка отчёта/);
  });
});

describe('agent handoff (AC-2)', () => {
  it('AC-2: orchestrator forbids pasting file contents into a subagent prompt', () => {
    expect(orchestratorAgent).toMatch(/Не вставляй в промпт содержимое файлов/);
  });

  it('AC-2: orchestrator passes the spec path, task number, AC and scope limits', () => {
    expect(orchestratorAgent).toMatch(/путь к спеке/);
    expect(orchestratorAgent).toMatch(/номер и текст задачи/);
    expect(orchestratorAgent).toMatch(/«Вне области»/);
  });

  it('AC-2: orchestrator reads the verdict token instead of prose', () => {
    expect(orchestratorAgent).toMatch(/`CHANGES_REQUESTED`/);
  });
});

describe('agent handoff (AC-3)', () => {
  it('AC-3: orchestrator reminds the user about /compact after a closed task', () => {
    expect(orchestratorAgent).toContain('/compact');
    expect(orchestratorAgent).toMatch(/Гигиена контекста/);
  });
});

describe('agent handoff (AC-4)', () => {
  it('AC-4: sdd-impl re-reads the file it wrote and checks for truncation', () => {
    expect(implAgent).toMatch(/перечитай файл через `read`/);
    expect(implAgent).toMatch(/усеч/);
  });

  it('AC-4: sdd-impl splits writes by file or logical block', () => {
    expect(implAgent).toMatch(/логическ/);
    expect(implAgent).toMatch(/счётчик строк/);
  });

  it('AC-4: sdd-test re-reads the file it wrote and checks for truncation', () => {
    expect(testAgent).toMatch(/перечитай файл через `read`/);
    expect(testAgent).toMatch(/усеч/);
  });
});

describe('agent handoff (AC-5)', () => {
  it('AC-5: sdd-spec does not copy TypeScript types into the spec', () => {
    expect(specAgent).toMatch(/Не копируй TypeScript-типы/);
    expect(specAgent).toMatch(/Канон типов — код/);
  });
});
