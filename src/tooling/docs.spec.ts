import { resolve } from 'node:path';
import { readFileSync as fsReadFileSync } from 'node:fs';

const cwd = process.cwd();
const agText = fsReadFileSync(resolve(cwd, 'AGENTS.md'), { encoding: 'utf8' });
const skLines: string[] = fsReadFileSync(resolve(cwd, '.opencode/skills/sdd/SKILL.md'), {
  encoding: 'utf8',
}).split(/\r?\n/);

describe('docs (AC-1..AC-2)', () => {
  it('AC-1: AGENTS.md содержит ссылку на SKILL.md', () => {
    expect(agText).toContain('.opencode/skills/sdd/SKILL.md');
  });

  it('AC-1: AGENTS.md не содержит заголовка "## Жёсткий порядок работы"', () => {
    expect(agText).not.toContain('## Жёсткий порядок работы');
  });

  it('AC-1: AGENTS.md не содержит заголовка "## Definition of Done"', () => {
    expect(agText).not.toContain('## Definition of Done');
  });

  describe('AC-2', () => {
    it('блок "Команды" в AGENTS.md ссылается на каталог спеки', () => {
      const commandsSectionStart = agText.indexOf('## Команды');
      const commandsSectionEnd = agText.indexOf('## Цепочка verify', commandsSectionStart);
      const commandsSection =
        commandsSectionStart === -1
          ? agText
          : agText.slice(commandsSectionStart, commandsSectionEnd);

      expect(commandsSection).toContain('spec'); // проверяем наличие упоминания каталога спеки
    });
  });
});

describe('docs (AC-3..AC-4)', () => {
  it('AC-3: SKILL.md содержит раздел "## Формат tasks.md"', () => {
    const index = skLines.findIndex((line) => line.trim() === '## Формат tasks.md');
    expect(index).toBeGreaterThan(-1);
    let filled = false;
    for (let i = index + 1; i < skLines.length && i < index + 5; i++) {
      if (skLines[i]!.trim() !== '') {
        filled = true;
        break;
      }
    }
    expect(filled).toBe(true);
  });

  it('AC-3: SKILL.md описывает непрерывный префикс [x] для задач', () => {
    const formatTasksSectionStart = skLines.findIndex(
      (line) => line.trim() === '## Формат tasks.md',
    );
    const formatTasksSectionEnd = skLines.findIndex(
      (line, i) => i > formatTasksSectionStart && /^#{1,2}\s/.test(line),
    );
    const sectionBody = skLines
      .slice(formatTasksSectionStart + 1, formatTasksSectionEnd || undefined)
      .join('\n');

    expect(sectionBody).toContain('непрерывно');
    expect(sectionBody).toContain('[x]');
  });

  it('AC-3: SKILL.md описывает допустимые диапазоны AC-2…AC-6 и AC-2-AC-6', () => {
    const formatTasksSectionStart = skLines.findIndex(
      (line) => line.trim() === '## Формат tasks.md',
    );
    const formatTasksSectionEnd = skLines.findIndex(
      (line, i) => i > formatTasksSectionStart && /^#{1,2}\s/.test(line),
    );
    const sectionBody = skLines
      .slice(formatTasksSectionStart + 1, formatTasksSectionEnd || undefined)
      .join('\n');

    expect(sectionBody).toMatch(/AC-\d+…AC-\d+/);
    expect(sectionBody).toMatch(/AC-\d+-AC-\d+/);
  });

  it('AC-4: SKILL.md содержит раздел "## Шаблон спеки"', () => {
    const index = skLines.findIndex((line) => line.trim() === '## Шаблон спеки');
    expect(index).toBeGreaterThan(-1);
    let filled = false;
    for (let i = index + 1; i < skLines.length && i < index + 5; i++) {
      if (skLines[i]!.trim() !== '') {
        filled = true;
        break;
      }
    }
    expect(filled).toBe(true);
  });

  it('AC-4: SKILL.md перечисляет три обязательных файла spec.md, plan.md, tasks.md', () => {
    const templateSectionStart = skLines.findIndex((line) => line.trim() === '## Шаблон спеки');
    const templateSectionEnd = skLines.findIndex(
      (line, i) => i > templateSectionStart && /^#{1,2}\s/.test(line),
    );
    const sectionBody = skLines
      .slice(templateSectionStart + 1, templateSectionEnd || undefined)
      .join('\n');

    expect(sectionBody).toMatch(/spec\.md/);
    expect(sectionBody).toMatch(/plan\.md/);
    expect(sectionBody).toMatch(/tasks\.md/);
  });

  it('AC-4: SKILL.md описывает правило выбора номера NNN', () => {
    const templateSectionStart = skLines.findIndex((line) => line.trim() === '## Шаблон спеки');
    const templateSectionEnd = skLines.findIndex(
      (line, i) => i > templateSectionStart && /^#{1,2}\s/.test(line),
    );
    const sectionBody = skLines
      .slice(templateSectionStart + 1, templateSectionEnd || undefined)
      .join('\n');

    expect(sectionBody).toMatch(/NNN|номер/);
  });

  it('AC-4: SKILL.md оговорит что 000-template — образец, а не реализуемая спека', () => {
    const templateSectionStart = skLines.findIndex((line) => line.trim() === '## Шаблон спеки');
    const templateSectionEnd = skLines.findIndex(
      (line, i) => i > templateSectionStart && /^#{1,2}\s/.test(line),
    );
    const sectionBody = skLines
      .slice(templateSectionStart + 1, templateSectionEnd || undefined)
      .join('\n');

    expect(sectionBody).toMatch(/000-template|образец|не\s*реализуемая|не\s*меняйте/i);
  });
});
