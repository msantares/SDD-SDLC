// spec: 002-sdd-guardrails
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
  devDependencies?: Record<string, string>;
};

const tsconfigSpec = JSON.parse(
  readFileSync(resolve(process.cwd(), 'apps', 'web', 'tsconfig.spec.json'), 'utf8'),
) as { compilerOptions?: { types?: string[] } };

describe('test toolchain', () => {
  it('AC-16: declares @types/node and enables node types for spec tests', () => {
    expect(pkg.devDependencies?.['@types/node']).toBeDefined();
    expect(tsconfigSpec.compilerOptions?.types).toContain('node');
  });
});
