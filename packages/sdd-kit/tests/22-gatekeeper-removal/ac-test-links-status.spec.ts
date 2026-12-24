// spec: 22-gatekeeper-removal
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// @ts-expect-error — .mjs модуль без декларации типов
import { collectErrors } from '../../src/sdd-gate.mjs';

const tempRoots: string[] = [];

const OPEN_TASKS = '# Задачи\n\n- [ ] 1. Задача (AC-1)\n';
const DONE_TASKS = '# Задачи\n\n- [x] 1. Задача (AC-1)\n';

/**
 * Фикстура: спека с AC-1 и один тестовый файл без AC-меток и без объявления
 * `// spec:`. Тестовый файл нужен, чтобы `checkAcTestLinks` не вышел рано при
 * пустом списке тестов; объявления нет, чтобы не проверять другие правила.
 */
function createRoot(status: string, tasks: string): string {
  const root = mkdtempSync(join(tmpdir(), 'sdd-ac-status-'));
  tempRoots.push(root);

  const specDir = join(root, 'specs', '9-sample');
  mkdirSync(specDir, { recursive: true });
  writeFileSync(
    join(specDir, 'spec.md'),
    `---\nid: 9-sample\nstatus: ${status}\n---\n\n## Критерии приёмки\n\n- **AC-1.** проверка\n`,
  );
  writeFileSync(join(specDir, 'tasks.md'), tasks);

  const testDir = join(root, 'apps', 'web', 'src', 'app');
  mkdirSync(testDir, { recursive: true });
  writeFileSync(
    join(testDir, 'sample.spec.ts'),
    [
      "import { describe, it, expect } from 'vitest';",
      '',
      "describe('sample', () => {",
      "  it('does something', () => {",
      '    expect(1).toBe(1);',
      '  });',
      '});',
      '',
    ].join('\n'),
  );

  return root;
}

describe('022 — пропуск AC↔тест по статусу спеки', () => {
  afterEach(() => {
    for (const root of tempRoots) {
      rmSync(root, { recursive: true, force: true });
    }
    tempRoots.length = 0;
  });

  it('AC-9: approved-спека без тестов даёт ошибку покрытия AC', async () => {
    const errors = await collectErrors(createRoot('approved', OPEN_TASKS));

    expect(errors.join('\n')).toContain('AC-1 не упомянут ни в одном тесте');
  });

  it('AC-9: review-спека без тестов даёт ошибку покрытия AC', async () => {
    const errors = await collectErrors(createRoot('review', OPEN_TASKS));

    expect(errors.join('\n')).toContain('AC-1 не упомянут ни в одном тесте');
  });

  it('AC-9: draft-спека без тестов не даёт ошибки покрытия AC', async () => {
    const errors = await collectErrors(createRoot('draft', OPEN_TASKS));

    expect(errors.join('\n')).not.toContain('AC-1 не упомянут ни в одном тесте');
  });

  it('AC-9: archived-спека без тестов не даёт ошибки покрытия AC', async () => {
    const errors = await collectErrors(createRoot('archived', DONE_TASKS));

    expect(errors.join('\n')).not.toContain('AC-1 не упомянут ни в одном тесте');
  });
});
