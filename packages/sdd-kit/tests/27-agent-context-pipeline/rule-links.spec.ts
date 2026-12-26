// spec: 27-agent-context-pipeline
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// @ts-expect-error — .mjs модуль без декларации типов
import { checkRuleLinks } from '../../src/sdd-gate.mjs';

function makeRoot(agents: Record<string, string>, rules: string[] = []): string {
  const root = mkdtempSync(join(tmpdir(), 'sdd-rule-links-'));
  mkdirSync(join(root, '.opencode', 'agents'), { recursive: true });
  mkdirSync(join(root, 'docs', 'rules'), { recursive: true });
  for (const rule of rules) {
    writeFileSync(join(root, 'docs', 'rules', rule), '# Модуль\n');
  }
  for (const [name, content] of Object.entries(agents)) {
    writeFileSync(join(root, '.opencode', 'agents', name), content);
  }
  return root;
}

const AGENT_HEADER = '---\ndescription: Проверочный агент\n---\n\n# Роль\n\n';

describe('AC-10: ссылки docs/rules/*.md в промптах агентов', () => {
  it('AC-10: битая ссылка docs/rules/<имя>.md — ошибка гейта с путём файла и строкой', async () => {
    const root = makeRoot({
      'sdd-impl.md': `${AGENT_HEADER}Правила: \`docs/rules/missing.md\`.\n`,
    });
    try {
      const errors = (await checkRuleLinks(root)).join('\n');

      expect(errors).toContain('.opencode/agents/sdd-impl.md');
      expect(errors).toContain('missing.md');
      expect(errors).toMatch(/\.md:\d+/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-10: ссылки на существующие модули проходят', async () => {
    const root = makeRoot(
      {
        'sdd-impl.md': `${AGENT_HEADER}Правила: \`docs/rules/permissions.md\`, см. [workflow](docs/rules/workflow.md).\n`,
      },
      ['permissions.md', 'workflow.md'],
    );
    try {
      expect(await checkRuleLinks(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-10: ссылка в markdown-ссылке тоже проверяется', async () => {
    const root = makeRoot({
      'sdd-review.md': `${AGENT_HEADER}См. [модуль](docs/rules/absent.md).\n`,
    });
    try {
      const errors = (await checkRuleLinks(root)).join('\n');

      expect(errors).toContain('sdd-review.md');
      expect(errors).toContain('docs/rules/absent.md');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
