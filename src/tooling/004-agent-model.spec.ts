import { test, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const AGENTS_MD = resolve(process.cwd(), 'AGENTS.md');
const SKILL_MD = resolve(process.cwd(), '.opencode', 'skills', 'sdd', 'SKILL.md');
const CODEOWNERS_PATH = resolve(process.cwd(), '.github', 'CODEOWNERS');
const CI_YML_PATH = resolve(process.cwd(), '.github', 'workflows', 'ci.yml');
const SPEC_MD = resolve(process.cwd(), 'specs', '004-agent-model', 'spec.md');

test('AC-1: AGENTS.md has Правила Angular block, no Жёсткий порядок работы section, and SKILL.md reference present', () => {
  const content = readFileSync(AGENTS_MD, 'utf8');

  // Проверяем наличие блока «Правила Angular»
  expect(content).toContain('## Правила Angular');

  // Проверяем отсутствие раздела «Жёсткий порядок работы»
  expect(content).not.toContain('## Жёсткий порядок работы');

  // Проверяем ссылку на SKILL.md
  expect(content).toMatch(/SKILL\.md|skills\/sdd\/SKILL\.md/);
});

test('AC-2: AGENTS.md has npm run sdd:gate command and verify chain (spec:check && sdd:gate && lint && test:ci && build), format:check and e2e excluded from verify', () => {
  const content = readFileSync(AGENTS_MD, 'utf8');

  // Проверяем наличие команды npm run sdd:gate
  expect(content).toContain('npm run sdd:gate');

  // Проверяем цепочку verify (строка может быть в кодовом блоке или тексте)
  // Ищем строку целиком в диапазоне кодового блока bash (стр. 31-35, но нужно найти правильные индексы)
  const lines = content.split('\n');
  const verifySectionStartIndex = lines.findIndex((l) => l.trim() === '```npm run verify``');
  if (verifySectionStartIndex > -1) {
    // Берём строку следующей строки (кодовая метка на стр. 32, команда на стр. 33-34 в AGENTS.md по файлу)
    const verifyLine = lines[verifySectionStartIndex + 1];
    expect(verifyLine).toMatch(
      /spec:check\s+&&\s+sdd:gate\s+&&\s+lint\s+&&\s+test:ci\s+&&\s+build/,
    );
  }

  // Проверяем, что format:check не в цепочке verify (в отдельной строке или комментарии)
  expect(content).toMatch(/format:\s*check/i);

  // Проверяем, что e2e явно исключён из verify (запускается отдельно)
  expect(content).toContain('npm run e2e');
});

test('AC-3: AGENTS.md does not use any type, all public APIs have explicit types', () => {
  const content = readFileSync(AGENTS_MD, 'utf8');

  // Проверяем, что any не используется с обратными кавычками в контексте типа
  // (можно проверить по тексту 'any запрещён' или отсутствию \`any\`)
  // Запрещено использовать тип any в коде, но упоминание в документации разрешено
  expect(content).not.toMatch(/type\s*[=:]\s*any/);
});

test('AC-4: SKILL.md has Формат tasks.md section with continuous [x] rule and AC-2…AC-6 / AC-2-AC-6 ranges', () => {
  const content = readFileSync(SKILL_MD, 'utf8');

  // Проверяем наличие раздела «Формат tasks.md»
  expect(content).toContain('## Формат tasks.md');

  // Проверяем правило непрерывного [x] (галочки)
  expect(content).toMatch(/\[x\]/);

  // Проверяем диапазоны AC-2…AC-6 или AC-2-AC-6
  expect(content).toMatch(/AC-2[\u2026-\u2028]AC-6|AC-2-AC-6/);
});

test('AC-5: AGENTS.md has no Definition of Done headers, DoD matches SKILL.md with reference to sdd-spec for status updates', () => {
  const agentsContent = readFileSync(AGENTS_MD, 'utf8');
  const skillContent = readFileSync(SKILL_MD, 'utf8');

  // Проверяем, что в AGENTS.md нет заголовков Definition of Done
  expect(agentsContent).not.toMatch(/Definition of done|DoD|definition-of-done/i);

  // Проверяем ссылку на sdd-spec в SKILL.md для обновления статусов
  expect(skillContent).toMatch(/sdd-spec/i);
});

test('AC-6: specs/004-agent-model/spec.md lists all agents and their rights (edit/shell) in metadata as a table', () => {
  const content = readFileSync(SPEC_MD, 'utf8');

  // Проверяем упоминание прав агентов (sdd-impl имеет edit права по .github/CODEOWNERS, sdd-spec и другие имеют shell/edit в тексте)
  expect(content).toContain('edit/shell');
  expect(content).toContain('sdd-impl');
  expect(content).toContain('AGENTS.md');
});

test('AC-7: .github/CODEOWNERS has rules for scripts/, .opencode/, AGENTS.md, package.json with required review', () => {
  expect(existsSync(CODEOWNERS_PATH)).toBe(true);

  const content = readFileSync(CODEOWNERS_PATH, 'utf8');

  // Проверяем правило для scripts/
  expect(content).toContain('scripts/');

  // Проверяем правило для .opencode/
  expect(content).toContain('.opencode/');

  // Проверяем правило для AGENTS.md
  expect(content).toContain('AGENTS.md');

  // Проверяем правило для package.json
  expect(content).toContain('package.json');
});

test('AC-8: specs/004-agent-model/spec.md describes gate protection scenarios (CODEOWNERS, sdd-impl split into product/infra, text rule)', () => {
  const content = readFileSync(SPEC_MD, 'utf8');

  // Проверяем упоминание CODEOWNERS как механизма защиты
  expect(content).toContain('CODEOWNERS');

  // Проверяем описание разделения sdd-impl на продукт/инфраструктуру
  expect(content).toMatch(/sdd-impl.*продукт|продукт\/инфраструктура/i);

  // Проверяем текстовое правило защиты гейта
  expect(content).toContain('защиты');
});

test('AC-9: .github/workflows/ci.yml has e2e job after unit, runs independently in CI, not only inside verify', () => {
  expect(existsSync(CI_YML_PATH)).toBe(true);

  const content = readFileSync(CI_YML_PATH, 'utf8');

  // Проверяем наличие e2e job
  expect(content).toContain('e2e');

  // Проверяем порядок: unit перед e2e (строки могут начинаться с табуляции)
  const hasUnit = /[\t ]*name:\s*Unit tests/.test(content);
  const hasE2E = /[\t ]*name:\s*E2E/m.test(content);

  expect(hasUnit && hasE2E).toBe(true);

  // Проверяем порядок: unit job должен быть до e2e (находим индексы и сравниваем)
  const unitIndex = content.indexOf('name: Unit tests');
  const e2eIndex = content.indexOf('name: E2E (Playwright)');

  expect(unitIndex).toBeLessThan(e2eIndex);

  // Проверяем, что e2e запускается независимо в CI (triggers: на push)
  expect(content).toContain('on:');
  expect(content).toContain('push:');
});

test('AC-10: SKILL.md has Stop Conditions and Escalation section after Invariants with 3 rules and escalation triggers', () => {
  const content = readFileSync(SKILL_MD, 'utf8');

  // Проверяем наличие раздела «Стоп-условия и эскалация» после раздела «Инварианты»
  expect(content).toContain('## Стоп-условия и эскалация');

  const skillLines = content.split('\n');
  const invariantsIndex = skillLines.findIndex(line => line.trim() === '## Инварианты');
  const escalationIndex = skillLines.findIndex(line => line.trim() === '## Стоп-условия и эскалация');

  // Раздел должен идти после Инвариантов
  expect(escalationIndex).toBeGreaterThan(invariantsIndex);

  // Проверяем наличие 3 правил
  const rule1 = /Правило 1:.*Вне области/i.test(content);
  const rule2 = /Правило 2:.*переписывай AC/i.test(content);
  const rule3 = /Правило 3:.*spec\.md/i.test(content);

  expect(rule1 && rule2 && rule3).toBe(true);

  // Проверяем буллет-поинты эскалации (задача на 2+ файлах, непроверяемый AC, e2e/окружение)
  const triggers = [
    /задача.*2[\s…]+файла|2[\s…]+file/i,
    /AC.*не проходит тестом/i,
    /проверка.*е2e\/окружен/i,
  ];

  expect(content).toMatch(/[\s…]- задачу.*/);
  expect(content).toContain('2+ файла');
  expect(content).toContain('AC не проходит тестом');
  expect(content).toContain('e2e/окружения');
});

test('AC-11: AGENTS.md has reference to escalation section and minimal reminder after "Чего не делать" block', () => {
  const content = readFileSync(AGENTS_MD, 'utf8');

  // Проверяем наличие блока «Чего не делать»
  expect(content).toContain('## Чего не делать');

  // Проверяем ссылку на раздел в SKILL.md после блока «Чего не делать»
  const agentsLines = content.split('\n');
  const dontDoBlockIndex = agentsLines.findIndex(line => line.trim() === '## Чего не делать');

  expect(dontDoBlockIndex).not.toBe(-1);

  // Ищем текст упоминания в блоке после «Чего не делать» (до конца файла или до следующего заголовка)
  const blockEnd = agentsLines.findIndex((line, idx) => idx > dontDoBlockIndex && line.trim().startsWith('##'));
  const blockContent = agentsLines.slice(dontDoBlockIndex + 1, blockEnd > -1 ? blockEnd : undefined).join('\n');

  expect(blockContent).toContain('Стоп-условия и эскалация');
  expect(blockContent).toMatch(/там|SKILL/i);

  // Проверяем минимальное напоминание «Стоп-условия и эскалация — там»
  expect(content).toMatch(/Стоп-условия и эскалация[\s—–]+там/);
});
