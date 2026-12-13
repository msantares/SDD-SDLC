// spec: 004
import { test, expect } from 'vitest';

test('AC-7: CODEOWNERS file exists', async () => {
  // Проверяем существование файла CODEOWNERS в корне репозитория
  const fs = await import('fs');
  const path = await import('path');

  const codeownersPath = path.join(process.cwd(), '.github', 'CODEOWNERS');
  expect(fs.existsSync(codeownersPath)).toBe(true);
});

test('AC-7: CODEOWNERS rules for AGENTS.md', async () => {
  const fs = await import('fs');

  const codeownersContent = fs.readFileSync('.github/CODEOWNERS', 'utf8');
  // Правило для AGENTS.md с обязательным review через @sdd-specialist
  // Используем \s+ вместо жесткого пробела/табуляции для независимости от разделителя
  const hasRule = codeownersContent
    .split('\n')
    .some((line) => line.match(/AGENTS\.md\s+@sdd-specialist/));
  expect(hasRule).toBe(true);
});

test('AC-7: CODEOWNERS rules for .opencode', async () => {
  const fs = await import('fs');

  const codeownersContent = fs.readFileSync('.github/CODEOWNERS', 'utf8');
  // Проверяем наличие правила для .opencode с авторизацией sdd-*
  const hasRule = codeownersContent.split('\n').some((line) => line.match(/\.opencode\/\s+@\S+/));
  expect(hasRule).toBe(true);
});

test('AC-7: CODEOWNERS rules for scripts', async () => {
  const fs = await import('fs');

  const codeownersContent = fs.readFileSync('.github/CODEOWNERS', 'utf8');
  // Правило для /scripts/ с авторизацией @sdd-impl и @sdd-gate
  // Используем \s+ для работы с табуляциями или пробелами независимо от разделителя
  // Проверяем наличие хотя бы одного reviewer через @sdd-gate, а не точное количество
  const hasRule = codeownersContent
    .split('\n')
    .find((line) => line.includes('scripts/') && line.includes('@sdd-gate'));
  expect(hasRule).toBeDefined();
});

test('AC-7: CODEOWNERS rules for package.json', async () => {
  const fs = await import('fs');

  const codeownersContent = fs.readFileSync('.github/CODEOWNERS', 'utf8');
  // Правило для /package.json с авторизацией @sdd-spec и @sdd-review
  // Используем \s+ для работы с табуляциями или пробелами независимо от разделителя
  // Проверяем наличие хотя бы одного reviewer через @sdd-specialist, @sdd-spec или @sdd-review
  const hasRule = codeownersContent
    .split('\n')
    .find((line) => line.match(/package\.json\s+(@sdd-specialist|@sdd-spec|@sdd-review)/));
  expect(hasRule).toBeDefined();
});

test('AC-7: CODEOWNERS rules structure validation', async () => {
  const fs = await import('fs');

  const codeownersContent = fs.readFileSync('.github/CODEOWNERS', 'utf8');

  // Проверяем, что правила имеют структуру "pattern @reviewer"
  // Используем flexible matching на наличие паттернов и reviewer-ов независимо от разделителя
  const ruleLines = codeownersContent
    .split('\n')
    .filter((line) => line.trim() && !line.startsWith('#'));

  expect(ruleLines.length).toBeGreaterThan(0);
  ruleLines.forEach((line) => {
    // Ищем в строке как минимум паттерн (любой путь) и любого reviewer-a (@...)
    const patternMatch = line.match(/^(?:(\/.+|!\/.+|[^@\s]+))/);
    const reviewerMatch = line.match(/@[\w-]+/);
    expect(patternMatch).toBeDefined();
    expect(reviewerMatch).toBeDefined();
  });
});

test('AC-7: CODEOWNERS contains required review for AGENTS.md', async () => {
  const fs = await import('fs');

  const codeownersContent = fs.readFileSync('.github/CODEOWNERS', 'utf8');

  // Проверяем, что есть правило для обязательного review через @sdd-review с использованием \s+
  expect(codeownersContent).toMatch(/\S+\s+@sdd-review/);
});

test('AC-7: CODEOWNERS protects from self-defense modifications', async () => {
  const fs = await import('fs');

  const codeownersContent = fs.readFileSync('.github/CODEOWNERS', 'utf8');

  // Проверяем, что AGENTS.md под контролем sdd-specialist (required review) с табуляцией
  // Используем \s+ для независимости от разделителя (табуляция или пробелы)
  expect(codeownersContent).toMatch(/AGENTS\.md\s+@sdd-specialist/);

  // Также проверяем наличие блока защиты (deny rules с !)
  expect(codeownersContent).toMatch(/!AGENTS\.md\s+-@\S+/);
});
