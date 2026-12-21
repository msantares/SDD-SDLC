// spec: 009-contract-verification
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Verify Validation', () => {
  it('should have a verify script in package.json (AC-5)', () => {
    const packageJsonPath = path.resolve('package.json');
    const content = fs.readFileSync(packageJsonPath, 'utf8');
    expect(content).toContain('"verify":');
  });
});
