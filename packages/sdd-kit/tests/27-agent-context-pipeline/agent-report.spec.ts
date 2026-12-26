// spec: 27-agent-context-pipeline
import { describe, expect, it } from 'vitest';

// @ts-expect-error — .mjs модуль без декларации типов
import { parseReport, validateReport } from '../../src/agent-report.mjs';

const VALID_REPORT = {
  agent: 'sdd-impl',
  spec: '27-agent-context-pipeline',
  task: 1,
  status: 'done',
  files: ['packages/sdd-kit/src/task-brief.mjs'],
  readModules: ['docs/rules/permissions.md'],
  checks: [{ cmd: 'npm run lint', exitCode: 0 }],
  assumptions: [],
  risks: [],
};

function reportBlock(data: unknown): string {
  return ['Отчёт субагента.', '', '```report', JSON.stringify(data, null, 2), '```', ''].join('\n');
}

function cloneReport(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(VALID_REPORT)) as Record<string, unknown>;
}

describe('AC-3: машинный отчёт субагента', () => {
  it('AC-3: parseReport извлекает JSON-блок ```report из отчёта', () => {
    const parsed = parseReport(reportBlock(VALID_REPORT));

    expect(parsed).toEqual(VALID_REPORT);
  });

  it('AC-3: validateReport принимает валидный отчёт', () => {
    expect(validateReport(VALID_REPORT)).toEqual([]);
  });

  it('AC-3: отчёт без блока — parseReport возвращает null', () => {
    expect(parseReport('Просто текст без машинного блока.')).toBeNull();
  });

  it('AC-3: битый JSON в блоке — parseReport возвращает null', () => {
    const broken = ['Отчёт.', '', '```report', '{ "agent": "sdd-impl", ', '```'].join('\n');

    expect(parseReport(broken)).toBeNull();
  });

  it('AC-3: validateReport сообщает об ошибке для не-объекта', () => {
    expect(validateReport(null).length).toBeGreaterThan(0);
  });

  it('AC-3: невалидный status даёт ошибку', () => {
    const report = { ...cloneReport(), status: 'ok' };
    const errors = validateReport(report).join('\n');

    expect(errors).toContain('status');
  });

  it('AC-3: пустой files даёт ошибку', () => {
    const report = { ...cloneReport(), files: [] };
    const errors = validateReport(report).join('\n');

    expect(errors).toContain('files');
  });

  it('AC-3: отсутствие обязательного поля даёт ошибку', () => {
    const report = cloneReport();
    delete report['assumptions'];
    const errors = validateReport(report).join('\n');

    expect(errors).toContain('assumptions');
  });
});
