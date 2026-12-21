// spec: 014-signal-state-testing-guide
import { describe, it, expect } from 'vitest';

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

describe('Signal-based State Testing Guide (AC-1, AC-2, AC-3)', () => {
  const guidePath = join(process.cwd(), 'docs', 'SIGNAL_TEST_STYLE_GUIDE.md');

  it('AC-1: SIGNAL_TEST_STYLE_GUIDE.md exists and contains the description of the testing hierarchy', async () => {
    const content = await readFile(guidePath, 'utf8');
    expect(content).toContain(
      '1. State & Logic (High Priority): Тестирование сигналов в сервисах и компонентах.',
    );
    expect(content).toContain('2. Component Behavior: Тестирование взаимодействия.');
    expect(content).toContain(
      '3. View/DOM (Low Priority): Проверка рендеринга только для критических сценариев.',
    );
  });

  it('AC-2: instructions for sdd-test state the priority of signals and service methods', async () => {
    // Приоритет закреплён в модуле `docs/rules/testing.md`, который `sdd-test`
    // читает перед работой (см. Knowledge Map в AGENTS.md).
    const rules = await readFile(join(process.cwd(), 'docs', 'rules', 'testing.md'), 'utf8');
    const sddTest = await readFile(
      join(process.cwd(), '.opencode', 'agents', 'sdd-test.md'),
      'utf8',
    );

    expect(rules).toContain('приоритет отдается проверке логики сигналов и методов сервисов');
    expect(sddTest).toContain('testing.md');
  });

  it('AC-3: principles in the guide require checking the result of an action (change in signal value) rather than side effects (DOM changes)', async () => {
    const content = await readFile(guidePath, 'utf8');
    expect(content).toMatch(/результат\w* действия/);
    expect(content).toContain(
      'вместо побочного эффекта (например, изменение класса в HTML или наличие элемента в DOM)',
    );
  });
});
