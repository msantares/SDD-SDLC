// spec: 4-agent-model
import { test, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const AGENTS_MD = resolve(process.cwd(), 'AGENTS.md');
const SKILL_MD = resolve(process.cwd(), '.opencode', 'skills', 'sdd', 'SKILL.md');
const ANGULAR_RULES = resolve(process.cwd(), 'docs', 'rules', 'angular.md');
const WORKFLOW_RULES = resolve(process.cwd(), 'docs', 'rules', 'workflow.md');
const CI_YML = resolve(process.cwd(), '.github', 'workflows', 'ci.yml');
const SPEC_MD = resolve(process.cwd(), 'specs', '4-agent-model', 'spec.md');
const PKG_JSON = resolve(process.cwd(), 'package.json');

test('AC-1: AGENTS.md has no Жёсткий порядок работы / Definition of Done, references SKILL.md, Angular rules live in docs/rules', () => {
  const content = readFileSync(AGENTS_MD, 'utf8');

  expect(content).not.toContain('## Жёсткий порядок работы');
  expect(content).not.toContain('## Definition of Done');
  expect(content).toContain('.opencode/skills/sdd/SKILL.md');
  // Правила Angular вынесены в docs/rules/angular.md (спека 011).
  expect(existsSync(ANGULAR_RULES)).toBe(true);
});

test('AC-3: AGENTS.md does not use `any` in code samples', () => {
  const content = readFileSync(AGENTS_MD, 'utf8');

  expect(content).not.toMatch(/:\s*any\b/);
});

test('AC-4: SKILL.md has Формат tasks.md with continuous [x] and AC ranges', () => {
  const content = readFileSync(SKILL_MD, 'utf8');
  const section = content.split('## Формат tasks.md')[1] ?? '';

  expect(section).toContain('- [ ] N.');
  expect(section).toContain('непрерывно');
  expect(section).toMatch(/AC-2…AC-6|AC-2-AC-6/);
});

test('AC-6: spec.md lists agents and their permissions', () => {
  const content = readFileSync(SPEC_MD, 'utf8');

  expect(content).toMatch(/\|\s*Агент|edit\/shell|edit.*shell/);
});

test('AC-8: spec.md describes gate protection scenarios', () => {
  const content = readFileSync(SPEC_MD, 'utf8');

  expect(content).toContain('CODEOWNERS');
  expect(content).toMatch(/самозащит|защит.*гейт|гейт.*защит/i);
});

test('AC-2: docs/rules/workflow.md pins the sdd:gate command and the exact verify chain', () => {
  const content = readFileSync(WORKFLOW_RULES, 'utf8');
  const pkg = JSON.parse(readFileSync(PKG_JSON, 'utf8')) as { scripts: { verify: string } };

  expect(content).toContain('## Команды');
  expect(content).toContain('npm run sdd:gate');
  expect(content).toContain(
    'npm run spec:check && npm run sdd:gate && npm run lint && npm run test:ci && npm run test:sdd && npm run build && npm run format:check',
  );
  expect(content).toContain('не входят');
  expect(content).toContain('e2e');
  // package.json не расходится с документированной цепочкой.
  expect(pkg.scripts.verify).toBe(
    'npm run spec:check && npm run sdd:gate && npm run lint && npm run test:ci && npm run test:sdd && npm run build && npm run format:check',
  );
});

test('AC-5: DoD lives only in SKILL.md and is updated by sdd-spec', () => {
  const agents = readFileSync(AGENTS_MD, 'utf8');
  const skill = readFileSync(SKILL_MD, 'utf8');
  const dod = skill.split('## Definition of Done')[1] ?? '';

  expect(agents).not.toContain('## Definition of Done');
  expect(skill).toContain('## Definition of Done');
  expect(dod).toContain('sdd-spec');
});

test('AC-9: ci.yml runs e2e as a separate job after unit, not inside verify', () => {
  const content = readFileSync(CI_YML, 'utf8');

  const unitIndex = content.search(/^ {2}unit:/m);
  const e2eIndex = content.search(/^ {2}e2e:/m);
  expect(unitIndex).toBeGreaterThan(-1);
  expect(e2eIndex).toBeGreaterThan(unitIndex);

  // Тело job'а e2e — до следующего job'а верхнего уровня.
  const nextJob = [...content.matchAll(/^ {2}[a-z][a-z0-9-]*:/gm)]
    .map((match) => match.index ?? 0)
    .filter((index) => index > e2eIndex)
    .sort((a, b) => a - b)[0];
  const e2eJob = content.slice(e2eIndex, nextJob);
  expect(e2eJob).toContain('npm run e2e');
  // verify не содержит e2e — см. docs/rules/workflow.md.
  const pkg = JSON.parse(readFileSync(PKG_JSON, 'utf8')) as { scripts: { verify: string } };
  expect(pkg.scripts.verify).not.toContain('e2e');
});

test('AC-11: Стоп-условия defined in SKILL.md, referenced from docs/rules/workflow.md, not duplicated', () => {
  const skill = readFileSync(SKILL_MD, 'utf8');
  const workflow = readFileSync(WORKFLOW_RULES, 'utf8');
  const agents = readFileSync(AGENTS_MD, 'utf8');

  expect(skill).toContain('## Стоп-условия и эскалация');
  expect(workflow).toContain('.opencode/skills/sdd/SKILL.md');
  expect(workflow).not.toContain('## Стоп-условия и эскалация');
  expect(agents).not.toContain('## Стоп-условия и эскалация');
});

test('AC-10: SKILL.md has Стоп-условия и эскалация after Инварианты with three rules', () => {
  const content = readFileSync(SKILL_MD, 'utf8');
  const start = content.indexOf('## Инварианты');
  const stopIndex = content.indexOf('## Стоп-условия и эскалация');

  expect(stopIndex).toBeGreaterThan(start);
  const section = content.slice(stopIndex, content.indexOf('## Definition of Done'));
  const rules = section.match(/Правило \d:/g) ?? [];
  expect(rules.length).toBeGreaterThanOrEqual(3);
  expect(section).toContain('Эскалация');
});
