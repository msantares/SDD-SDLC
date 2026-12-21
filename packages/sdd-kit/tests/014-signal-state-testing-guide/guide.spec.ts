// spec: 014
// spec: 014-signal-state-testing-guide
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Signal-based State Testing Guide Documentation', () => {
  it('AC-1: SIGNAL_TEST_STYLE_GUIDE.md exists and contains the description of the testing hierarchy', () => {
    const filePath = path.resolve('docs', 'SIGNAL_TEST_STYLE_GUIDE.md');
    const exists = fs.existsSync(filePath);
    expect(exists).toBe(true);

    const content = fs.readFileSync(filePath, 'utf8');
    expect(content).toContain(
      '1. State & Logic (High Priority): Тестирование сигналов в сервисах и компонентах.',
    );
    expect(content).toContain('2. Component Behavior: Тестирование взаимодействия.');
    expect(content).toContain(
      '3. View/DOM (Low Priority): Проверка рендеринга только для критических сценариев.',
    );
  });
});
