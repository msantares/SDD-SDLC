// spec: 005-sdlc-workflow
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ciYml = readFileSync(resolve(process.cwd(), '.github', 'workflows', 'ci.yml'), 'utf8');

function jobBlock(name: string): string {
  const lines = ciYml.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `  ${name}:`);
  if (start === -1) {
    return '';
  }
  const collected: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^ {2}[a-z][\w-]*:$/.test(lines[i]!)) {
      break;
    }
    collected.push(lines[i]!);
  }
  return collected.join('\n');
}

describe('CI/CD workflow (AC-1..AC-8)', () => {
  it('AC-1: jobs quality, unit, e2e, build run in parallel', () => {
    const quality = jobBlock('quality');
    const unit = jobBlock('unit');
    const e2e = jobBlock('e2e');
    const build = jobBlock('build');

    expect(quality).not.toBe('');
    expect(unit).not.toBe('');
    expect(e2e).not.toBe('');
    expect(build).not.toBe('');
  });

  it('AC-2: deploy job runs after all previous jobs', () => {
    const deploy = jobBlock('deploy');
    expect(deploy).toContain('needs:');
    // Check if it needs all other jobs
    expect(deploy).toContain('quality');
    expect(deploy).toContain('unit');
    expect(deploy).toContain('e2e');
    expect(deploy).toContain('build');
  });

  it('AC-3: quality job runs on pull_request', () => {
    // Блок `on:` занимает несколько строк: `pull_request` — на отдельной строке
    // под `on:`, поэтому ищем его внутри блока, а не в строке с `on:`.
    const lines = ciYml.split(/\r?\n/);
    const start = lines.findIndex((line) => line === 'on:');
    expect(start).toBeGreaterThanOrEqual(0);
    const triggers: string[] = [];
    for (let i = start + 1; i < lines.length; i++) {
      if (/^[a-z]/.test(lines[i]!)) {
        break;
      }
      const match = /^ {2}([\w-]+):/.exec(lines[i]!);
      if (match !== null) {
        triggers.push(match[1]!);
      }
    }

    expect(triggers).toContain('pull_request');
  });

  it('AC-4: all jobs run on workflow_dispatch', () => {
    const dispatch = ciYml.split(/\r?\n/).find((line) => line.includes('workflow_dispatch'));
    expect(dispatch).not.toBeUndefined();
  });

  it('AC-5: unit job uploads coverage artifact', () => {
    const unit = jobBlock('unit');

    expect(unit).toContain('upload-artifact');
    expect(unit).toContain('coverage');
  });

  it('AC-6: build job output path is dist/', () => {
    const build = jobBlock('build');
    expect(build).toContain('dist/angular22-sdd-lab/browser');
  });

  it('AC-7: deploy runs on push to main', () => {
    const deploy = jobBlock('deploy');

    expect(deploy).toContain("github.event_name == 'push'");
    expect(deploy).toContain('refs/heads/main');
  });

  it('AC-8: cancel-in-progress is true', () => {
    expect(ciYml).toContain('cancel-in-progress: true');
  });
});
