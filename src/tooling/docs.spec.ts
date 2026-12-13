// spec: 003
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync as fsReadFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const gatePath = resolve(process.cwd(), 'scripts', 'sdd-gate.mjs');
const roots: string[] = [];

/** Creates a fixture root containing only the given files. */
function createRoot(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), 'docs-gate-'));
  roots.push(root);
  for (const [relPath, content] of Object.entries(files)) {
    const file = join(root, relPath);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  return root;
}

function runGate(root: string): { readonly status: number | null; readonly stderr: string } {
  const result = spawnSync(process.execPath, [gatePath, '--root', root], { encoding: 'utf8' });
  return { status: result.status, stderr: String(result.stderr ?? '') };
}

const SHARED_LINE = '- Правило регламента, которое занимает больше сорока символов.';

const SKILL_WITH_LINE = [
  '---',
  'name: sdd',
  'description: Fixture skill',
  '---',
  '',
  '## Инварианты',
  '',
  SHARED_LINE,
  '',
  '## Definition of Done',
  '',
  '- Проверки зелёные.',
  '',
  '## Порядок конвейера',
  '',
  '- Одна задача.',
  '',
  '## Шаблон спеки',
  '',
  '- Три файла.',
  '',
  '## Готовность задачи',
  '',
  '- Критерий выполнен.',
  '',
].join('\n');

const SPEC_FIXTURE = [
  '---',
  'id: 001',
  'status: approved',
  '---',
  '',
  '# Fixture',
  '',
  '## Критерии приёмки',
  '',
  '- **AC-1.** Дано что-то.',
  '',
].join('\n');

const TASKS_FIXTURE = [
  '---',
  'id: 001',
  'status: approved',
  '---',
  '',
  '- [ ] 1. Задача AC-1',
  '',
].join('\n');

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

  it('AC-5: fails when AGENTS.md repeats a regulation line from SKILL.md', () => {
    const root = createRoot({
      '.opencode/skills/sdd/SKILL.md': SKILL_WITH_LINE,
      'AGENTS.md': ['# Agents', '', '## Чего не делать', '', SHARED_LINE, ''].join('\n'),
    });

    const result = runGate(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('AGENTS.md');
    expect(result.stderr).toContain('дублирует');
  });

  it('AC-6: skips the duplicate check when AGENTS.md or SKILL.md is absent', () => {
    const root = createRoot({
      '.opencode/skills/sdd/SKILL.md': SKILL_WITH_LINE,
      'specs/001-fixture/spec.md': SPEC_FIXTURE,
      'specs/001-fixture/tasks.md': TASKS_FIXTURE,
    });

    const result = runGate(root);

    expect(result.status).toBe(0);
  });

  afterEach(() => {
    for (const root of roots.splice(0)) {
      rmSync(root, { recursive: true, force: true });
    }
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
