// spec: 27-agent-context-pipeline
import { describe, expect, it } from 'vitest';

// @ts-expect-error — .mjs модуль без декларации типов
import { MAX_ATTEMPTS, validateState } from '../../src/pipeline-state.mjs';

const VALID_STATE = {
  spec: '27-agent-context-pipeline',
  task: 1,
  step: 'impl',
  attempts: 2,
  updatedAt: '2026-12-24T10:00:00Z',
  history: [
    {
      step: 'test',
      agent: 'sdd-test',
      result: 'red',
      at: '2026-12-24T09:40:00Z',
    },
  ],
};

const REQUIRED_FIELDS = ['spec', 'task', 'step', 'attempts', 'updatedAt'];

function cloneState(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(VALID_STATE)) as Record<string, unknown>;
}

describe('AC-4: внешнее состояние конвейера', () => {
  it('AC-4: валидное состояние проходит validateState', () => {
    expect(validateState(VALID_STATE)).toEqual([]);
  });

  it('AC-4: невалидный step даёт ошибку', () => {
    const state = { ...cloneState(), step: 'deploy' };
    const errors = validateState(state).join('\n');

    expect(errors).toContain('step');
  });

  it('AC-4: отрицательный attempts даёт ошибку', () => {
    const state = { ...cloneState(), attempts: -1 };
    const errors = validateState(state).join('\n');

    expect(errors).toContain('attempts');
  });

  it('AC-4: не-ISO updatedAt даёт ошибку', () => {
    const state = { ...cloneState(), updatedAt: '24.12.2026 10:00' };
    const errors = validateState(state).join('\n');

    expect(errors).toContain('updatedAt');
  });

  it('AC-4: отсутствие обязательного поля даёт ошибку', () => {
    for (const field of REQUIRED_FIELDS) {
      const state = cloneState();
      delete state[field];
      const errors = validateState(state).join('\n');

      expect(errors, field).toContain(field);
    }
  });
});

describe('AC-6: лимит кругов исправлений', () => {
  it('AC-6: attempts, равный MAX_ATTEMPTS, даёт ошибку превышен лимит кругов', () => {
    expect(MAX_ATTEMPTS).toBe(3);
    const state = { ...cloneState(), attempts: MAX_ATTEMPTS };

    expect(validateState(state).join('\n')).toContain('превышен лимит кругов');
  });

  it('AC-6: attempts на один меньше MAX_ATTEMPTS валиден', () => {
    const state = { ...cloneState(), attempts: MAX_ATTEMPTS - 1 };

    expect(state['attempts']).toBeLessThan(MAX_ATTEMPTS);
    expect(validateState(state)).toEqual([]);
  });
});
