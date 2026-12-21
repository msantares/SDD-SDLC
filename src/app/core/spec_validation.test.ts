// spec: 009-contract-verification
import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

describe('Specification Validation (AC-1, AC-2, AC-3, AC-4, AC-5)', () => {
  const specPath = join(process.cwd(), 'specs/009-contract-verification/spec.md');
  const tasksPath = join(process.cwd(), 'specs/009-contract-verification/tasks.md');

  it('test_ac_ids_exist (AC-1, AC-5)', async () => {
    const spec = await readFile(specPath, 'utf8');
    const acMatches = spec.match(/AC-\d+/g) || [];
    const uniqueIds = new Set();

    for (const id of acMatches) {
      expect(id).toMatch(/^AC-\d+$/);
      uniqueIds.add(id);
    }

    // Check if all AC-N are unique
    const count = acMatches.length;
    expect(uniqueIds.size).toBe(count);
  });

  it('test_ac_coverage (AC-1, AC-5)', async () => {
    const spec = await readFile(specPath, 'utf8');
    const tasks = await readFile(tasksPath, 'utf8');

    const acIds = [...new Set(spec.match(/AC-\d+/g) || [])];

    for (const id of acIds) {
      expect(tasks).toContain(id);
    }
  });

  it('test_tasks_have_test_reference (AC-2, AC-3, AC-4)', async () => {
    const tasks = await readFile(tasksPath, 'utf8');
    const lines = tasks.split('\n');

    // Check AC-2 and AC-3: tasks with AC-N should have Test_Reference
    // This is a simple check for the existence of Test_Reference in lines that mention AC-N
    for (const line of lines) {
      if (line.includes('AC-') && line.includes('- [x]')) {
        expect(line).toContain('Test_Reference');
        // AC-3: check if it's not empty (simplified)
        const refMatch = line.match(/Test_Reference.*(\S+)/);
        expect(refMatch).not.toBeNull();
        expect(refMatch![1].length).toBeGreaterThan(0);
      }
    }
  });
});
