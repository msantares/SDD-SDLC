// spec: 005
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

describe('CI workflow', () => {
  it('AC-1: runs quality, unit, e2e and build jobs', () => {
    for (const job of ['quality', 'unit', 'e2e', 'build']) {
      expect(jobBlock(job), job).not.toBe('');
    }
  });

  it('AC-2: deploy runs only after every other job succeeded', () => {
    const deploy = jobBlock('deploy');

    expect(deploy).toContain('needs: [quality, unit, e2e, build]');
  });

  it('AC-3: pull requests trigger the quality job', () => {
    const onSection = ciYml.slice(ciYml.indexOf('\non:'), ciYml.indexOf('\npermissions:'));

    expect(onSection).toContain('pull_request');
    expect(ciYml).toContain("github.event_name == 'pull_request'");
  });

  it('AC-4: workflow_dispatch runs all jobs without a push event', () => {
    expect(ciYml.slice(0, ciYml.indexOf('\npermissions:'))).toContain('workflow_dispatch');
    expect(ciYml).not.toMatch(/workflow_dispatch:\s*\n\s+branches:/);
  });

  it('AC-5: coverage reports are uploaded as an artifact', () => {
    const unit = jobBlock('unit');

    expect(unit).toContain('actions/upload-artifact@');
    expect(unit).toContain('path: coverage');
  });

  it('AC-6: the build job publishes dist/angular22-sdd-lab/browser', () => {
    expect(jobBlock('build')).toContain('path: dist/angular22-sdd-lab/browser');
  });

  it('AC-7: production deploy is restricted to a push to main', () => {
    const deploy = jobBlock('deploy');

    expect(deploy).toContain('refs/heads/main');
    expect(deploy).toContain('npx wrangler pages deploy');
  });

  it('AC-8: concurrent runs are cancelled in progress', () => {
    expect(ciYml).toContain('cancel-in-progress: true');
  });
});
