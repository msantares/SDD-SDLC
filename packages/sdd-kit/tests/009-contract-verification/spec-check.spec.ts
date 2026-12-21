// spec: 009-contract-verification
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Spec Check Validation', () => {
  it('should have a spec-check script available (AC-4)', () => {
    const specCheckPath = path.resolve('packages/sdd-kit/src/spec-check.mjs');
    expect(fs.existsSync(specCheckPath)).toBe(true);
  });
});
