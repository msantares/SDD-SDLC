// spec: 009-contract-verification
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Plan Validation', () => {
  it('should have a plan.md file in the spec directory (AC-2)', () => {
    const planPath = path.resolve('specs/009-contract-verification/plan.md');
    expect(fs.existsSync(planPath)).toBe(true);
  });

  it('should contain Test_Reference description in plan.md (AC-3)', () => {
    const planPath = path.resolve('specs/009-contract-verification/plan.md');
    const content = fs.readFileSync(planPath, 'utf8');
    expect(content).toContain('Test_Reference');
  });
});
