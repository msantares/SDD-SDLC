// spec: 27-agent-context-pipeline
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function read(file: string): string {
  return readFileSync(resolve(process.cwd(), file), 'utf8');
}

const ORCHESTRATOR = '.opencode/agents/sdd-orchestrator.md';
const PERMISSIONS = 'docs/rules/permissions.md';
const PLUGIN = '.opencode/plugins/dev-tools.ts';

describe('Delegation protocol and pipeline state (AC-2, AC-6, AC-7)', () => {
  it('AC-7: промпт оркестратора не требует копировать пункты AC из спеки', () => {
    const orchestrator = read(ORCHESTRATOR);

    expect(orchestrator).not.toContain('Копируй соответствующие пункты из спеки');
    expect(orchestrator).toContain('reports/briefs/');
  });

  it('AC-6: шаг 9 алгоритма сверяет attempts вместо лимита в два круга', () => {
    const orchestrator = read(ORCHESTRATOR);
    const step9 = orchestrator.split(/\r?\n/).find((line) => line.startsWith('9. '));

    expect(orchestrator).not.toMatch(/не больше двух кругов/i);
    expect(step9).toBeDefined();
    expect(step9).toMatch(/attempts/);
  });

  it('AC-2: dev_tools allow на task-brief.mjs есть в промпте и в permissions.md', () => {
    const orchestrator = read(ORCHESTRATOR);
    const permissions = read(PERMISSIONS);

    expect(orchestrator).toMatch(
      /action:\s*dev_tools\s*\n\s*resource:\s*'node packages\/sdd-kit\/src\/task-brief\.mjs \*'\s*\n\s*effect:\s*allow/,
    );
    expect(permissions).toContain('node packages/sdd-kit/src/task-brief.mjs *');
  });

  it('AC-2: инструмент task_brief проверяет права и запускает генератор без shell', () => {
    const plugin = read(PLUGIN);

    expect(plugin).toContain("name: 'task_brief'");
    expect(plugin).toContain('task-brief.mjs');
    // Права проверяются по action dev_tools, запуск — runFile без shell.
    expect(plugin).toMatch(/assertPermission\(context, command\)/);
  });

  it('AC-12: SKILL.md содержит правило эскалации после MAX_ATTEMPTS, оркестратор ссылается на раздел', () => {
    const skill = read('.opencode/skills/sdd/SKILL.md');
    const orchestrator = read(ORCHESTRATOR);
    const start = skill.indexOf('## Стоп-условия и эскалация');
    const end = skill.indexOf('## Definition of Done');
    const section = start === -1 ? '' : skill.slice(start, end);

    expect(start).toBeGreaterThan(-1);
    expect(section).toContain('MAX_ATTEMPTS');
    expect(section).toContain('attempts');
    expect(orchestrator).toContain('Стоп-условия и эскалация');
  });
});
