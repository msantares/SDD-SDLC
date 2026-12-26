// spec: 27-agent-context-pipeline
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// @ts-expect-error — .mjs модуль без декларации типов
import { knownScripts, validateReport } from '../../src/agent-report.mjs';

function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'sdd-report-'));
  mkdirSync(join(root, 'docs', 'rules'), { recursive: true });
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ scripts: { lint: 'eslint .', 'test:ci': 'ng test' } }),
  );
  writeFileSync(
    join(root, 'AGENTS.md'),
    [
      '# AGENTS',
      '',
      '## Knowledge Map',
      '',
      '| Агент      | Модули                   | Справочные       |',
      '| ---------- | ------------------------ | ---------------- |',
      '| `sdd-impl` | `permissions`, `workflow` | `implementation` |',
      '',
    ].join('\n'),
  );
  return root;
}

function report(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    agent: 'sdd-impl',
    spec: '27-agent-context-pipeline',
    task: 1,
    status: 'done',
    files: ['packages/sdd-kit/src/agent-report.mjs'],
    readModules: ['docs/rules/permissions.md'],
    checks: [{ cmd: 'npm run lint', exitCode: 0 }],
    assumptions: [],
    risks: [],
    ...overrides,
  };
}

describe('AC-9: проверки в отчёте сверяются с package.json и evidence', () => {
  it('AC-9: knownScripts(root) возвращает имена скриптов package.json', () => {
    const root = makeRoot();
    try {
      expect(knownScripts(root)).toEqual(['lint', 'test:ci']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-9: checks[].cmd с префиксом npm run сопоставляется со скриптом', () => {
    const root = makeRoot();
    try {
      expect(validateReport(report(), root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-9: неизвестная команда в checks[].cmd даёт ошибку', () => {
    const root = makeRoot();
    try {
      const data = report({ checks: [{ cmd: 'npm run deploy', exitCode: 0 }] });
      const errors = validateReport(data, root).join('\n');

      expect(errors).toContain('deploy');
      expect(errors).toContain('package.json');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-9: ненулевой exitCode без evidence даёт ошибку', () => {
    const root = makeRoot();
    try {
      const data = report({ checks: [{ cmd: 'npm run lint', exitCode: 1 }] });
      const errors = validateReport(data, root).join('\n');

      expect(errors).toContain('evidence');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-9: валидный отчёт с evidence для красной проверки проходит', () => {
    const root = makeRoot();
    try {
      const data = report({
        checks: [
          {
            cmd: 'npm run lint',
            exitCode: 1,
            evidence: "error  'foo' is defined but never used",
          },
        ],
      });

      expect(validateReport(data, root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('AC-11: readModules обязателен и сверяется с Knowledge Map', () => {
  it('AC-11: пустой readModules даёт ошибку', () => {
    const root = makeRoot();
    try {
      const errors = validateReport(report({ readModules: [] }), root).join('\n');

      expect(errors).toContain('readModules');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('AC-11: модуль не из Knowledge Map этого агента даёт ошибку', () => {
    const root = makeRoot();
    try {
      const data = report({ readModules: ['docs/rules/testing.md'] });
      const errors = validateReport(data, root).join('\n');

      expect(errors).toContain('testing.md');
      expect(errors).toContain('sdd-impl');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
