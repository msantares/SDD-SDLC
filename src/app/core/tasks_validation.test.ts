// spec: 009-contract-verification
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Tasks Validation', () => {
  it('should have a tasks.md file in the spec directory (AC-2)', () => {
    const tasksPath = path.resolve('specs/009-contract-verification/tasks.md');
    expect(fs.existsSync(tasksPath)).toBe(true);
  });

  it('should contain Test_Reference examples in tasks.md (AC-3)', () => {
    const tasksPath = path.resolve('specs/009-contract-verification/tasks.md');
    const content = fs.readFileSync(tasksPath, 'utf8');
    expect(content).toContain('Test_Reference');
  });
});
