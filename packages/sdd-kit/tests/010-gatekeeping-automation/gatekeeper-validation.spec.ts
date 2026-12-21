// spec: 010-gatekeeping-automation
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const REPO_ROOT = process.cwd();
const SCRIPTS_DIR = resolve(REPO_ROOT, 'packages', 'sdd-kit', 'gatekeeper');
const CHECK_SPEC = resolve(SCRIPTS_DIR, 'check-spec.sh');
const CHECK_TASKS = resolve(SCRIPTS_DIR, 'check-tasks.sh');
const CHECK_VERIFY = resolve(SCRIPTS_DIR, 'check-verify.sh');

const tempDirs: string[] = [];

/**
 * `bash` из PATH на Windows ведёт в WSL и не видит Windows-пути, поэтому ищем
 * Git Bash явно. На Linux/macOS подходит системный bash.
 */
function bashPath(): string {
  if (process.platform !== 'win32') {
    return 'bash';
  }
  const candidates: (string | undefined)[] = [
    process.env['BASH_PATH'],
    process.env['ProgramFiles'] !== undefined
      ? join(process.env['ProgramFiles'], 'Git', 'bin', 'bash.exe')
      : undefined,
    process.env['ProgramFiles(x86)'] !== undefined
      ? join(process.env['ProgramFiles(x86)'], 'Git', 'bin', 'bash.exe')
      : undefined,
    'C:\\Program Files\\Git\\bin\\bash.exe',
  ];
  return (
    candidates.find((path): path is string => path !== undefined && existsSync(path)) ?? 'bash'
  );
}

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'gatekeeper-validate-'));
  tempDirs.push(dir);
  return dir;
}

interface ScriptResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

function runScript(script: string, args: string[] = [], cwd: string = REPO_ROOT): ScriptResult {
  const result = spawnSync(bashPath(), [script, ...args], { cwd, encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

describe('Gatekeeping validation', () => {
  afterEach(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it('check-spec.sh fails when spec.md is missing (AC-1)', () => {
    const result = runScript(CHECK_SPEC, [makeTempDir()]);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Error: spec.md not found');
  });

  it('check-spec.sh fails when status is not approved (AC-2)', () => {
    const dir = makeTempDir();
    writeFileSync(join(dir, 'spec.md'), 'status: pending\n\n# Some content');

    const result = runScript(CHECK_SPEC, [dir]);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("must have 'status: approved'");
  });

  it('check-spec.sh succeeds for an approved spec.md (AC-2)', () => {
    const dir = makeTempDir();
    writeFileSync(join(dir, 'spec.md'), 'status: approved\n\n# Some content');

    const result = runScript(CHECK_SPEC, [dir]);

    expect(result.status, result.stderr).toBe(0);
  });

  it('check-tasks.sh fails on open tasks (AC-3)', () => {
    const root = makeTempDir();
    const dir = join(root, 'specs', '001-test');
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'tasks.md'),
      '- [ ] Open task\nTest_Reference: src/app/core/x.test.ts\n',
    );

    const result = runScript(CHECK_TASKS, [], root);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Error: Open tasks found');
  });

  it('check-verify.sh fails without the marker file (AC-4)', () => {
    const result = runScript(CHECK_VERIFY, [], makeTempDir());

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Error: Success marker file .verify_success not found');
  });

  it('check-verify.sh succeeds when the marker exists (AC-4)', () => {
    const dir = makeTempDir();
    writeFileSync(join(dir, '.verify_success'), '');

    const result = runScript(CHECK_VERIFY, [], dir);

    expect(result.status, result.stderr).toBe(0);
  });
});
