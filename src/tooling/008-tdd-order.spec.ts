// spec: 008
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const skillLines = readFileSync(
  resolve(process.cwd(), '.opencode', 'skills', 'sdd', 'SKILL.md'),
  'utf8',
).split(/\r?\n/);

function readAgent(name: string): string {
  return readFileSync(resolve(process.cwd(), '.opencode', 'agents', name), 'utf8');
}

/** Returns the numbered steps of the "Порядок конвейера" section as `[number, text]`. */
function pipelineSteps(): [number, string][] {
  const start = skillLines.findIndex((line) => line.trim() === '## Порядок конвейера');
  const steps: [number, string][] = [];
  for (let i = start + 1; i > 0 && i < skillLines.length; i++) {
    const line = skillLines[i]!;
    if (/^##\s/.test(line)) {
      break;
    }
    const match = /^(\d+)\.\s+(.*)$/.exec(line.trim());
    if (match) {
      steps.push([Number(match[1]), match[2]!]);
    }
  }
  return steps;
}

function stepOf(agent: string): [number, string] {
  const found = pipelineSteps().find(([, text]) => text.includes(agent));
  expect(found, `шаг ${agent} отсутствует`).toBeDefined();
  return found!;
}

function agentSteps(name: string): number {
  const match = /^steps:\s*(\d+)\s*$/m.exec(readAgent(name));
  expect(match, `нет поля steps у ${name}`).not.toBeNull();
  return Number(match![1]);
}

describe('pipeline order', () => {
  it('AC-1: runs sdd-test before sdd-impl', () => {
    const testStep = stepOf('`sdd-test`');
    const implStep = stepOf('`sdd-impl`');

    expect(testStep[0]).toBeLessThan(implStep[0]);
  });

  it('AC-2: describes the red phase of the test step', () => {
    const [, text] = stepOf('`sdd-test`');

    expect(text.toLowerCase()).toContain('падает');
    expect(text.toLowerCase()).toMatch(/до реализации/);
  });

  it('AC-3: gives both agents at least 40 steps', () => {
    expect(agentSteps('sdd-test.md')).toBeGreaterThanOrEqual(40);
    expect(agentSteps('sdd-impl.md')).toBeGreaterThanOrEqual(40);
  });

  it('AC-4: keeps sdd-test limited to test files', () => {
    const agent = readAgent('sdd-test.md');

    expect(agent).toMatch(/resource:\s*'\*'\s*\n\s*effect:\s*deny/);
    expect(agent).toMatch(/resource:\s*'src\/\*\*\/\*\.spec\.ts'\s*\n\s*effect:\s*allow/);
    expect(agent).toMatch(/resource:\s*'e2e\/\*\*'\s*\n\s*effect:\s*allow/);
    expect(agent).not.toMatch(/resource:\s*'src\/app\/\*\*'\s*\n\s*effect:\s*allow/);
  });
});
