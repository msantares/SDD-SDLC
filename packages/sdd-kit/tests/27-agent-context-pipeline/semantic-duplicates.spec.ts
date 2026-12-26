// spec: 27-agent-context-pipeline
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// @ts-expect-error — .mjs модуль без декларации типов
import { checkSemanticDuplicates } from '../../src/sdd-gate.mjs';

function makeRoot(agentBody: string, ruleBody: string): string {
  const root = mkdtempSync(join(tmpdir(), 'sdd-semantic-'));
  mkdirSync(join(root, '.opencode', 'agents'), { recursive: true });
  mkdirSync(join(root, 'docs', 'rules'), { recursive: true });
  writeFileSync(
    join(root, '.opencode', 'agents', 'sdd-impl.md'),
    `---\ndescription: Реализатор\n---\n\n# Роль\n\n${agentBody}\n`,
  );
  writeFileSync(join(root, 'docs', 'rules', 'workflow.md'), `# Workflow\n\n${ruleBody}\n`);
  return root;
}

describe('AC-13: семантические дубли строк между промптами и модулями', () => {
  it('AC-13: перефразированный дубль (тот же набор значимых слов) — ошибка гейта', async () => {
    const root = makeRoot(
      'Проверяй сборку проекта перед слиянием изменений в репозитории.',
      'Изменений слиянием проекта сборку в репозитории проверяй!',
    );
    try {
      const errors = (await checkSemanticDuplicates(root)).join('\n');

      expect(errors).toContain('sdd-impl.md');
      expect(errors).toContain('семантический дубль');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-13: строки короче 40 символов игнорируются', async () => {
    const root = makeRoot('Проверяй сборку проекта.', 'Сборку проекта проверяй.');
    try {
      expect(await checkSemanticDuplicates(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-13: слова короче 6 символов не участвуют в сравнении', async () => {
    const root = makeRoot(
      'Иди в лес и там ищи это, и то, и всё, и так, и вот так вот.',
      'Иди в лес и там ищи то, и это, и всё, и так, и вот так тоже.',
    );
    try {
      expect(await checkSemanticDuplicates(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-13: уникальные строки проходят', async () => {
    const root = makeRoot(
      'Реализатор вносит минимальные правки ровно под задачу спеки.',
      'Верификатор запускает проверки и фиксирует точные результаты команд.',
    );
    try {
      expect(await checkSemanticDuplicates(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
