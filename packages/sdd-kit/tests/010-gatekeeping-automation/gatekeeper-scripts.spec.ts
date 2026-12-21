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
  const dir = mkdtempSync(join(tmpdir(), 'gatekeeper-test-'));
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

function writeTasks(root: string, specName: string, content: string): void {
  const dir = join(root, 'specs', specName);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'tasks.md'), content);
}

describe('Gatekeeper scripts', () => {
  afterEach(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it('check-spec.sh exists (AC-1)', () => {
    expect(existsSync(CHECK_SPEC)).toBe(true);
  });

  it('check-tasks.sh exists (AC-3)', () => {
    expect(existsSync(CHECK_TASKS)).toBe(true);
  });

  it('check-verify.sh exists (AC-4)', () => {
    expect(existsSync(CHECK_VERIFY)).toBe(true);
  });

  it('check-tasks.sh passes when every task has Test_Reference (AC-5)', () => {
    const root = makeTempDir();
    writeTasks(
      root,
      '001-test',
      '- [x] Task 1\nTest_Reference: src/app/core/gatekeeper_scripts.test.ts\n\n- [x] Task 2\nTest_Reference: src/app/core/gatekeeper_scripts.test.ts\n',
    );

    const result = runScript(CHECK_TASKS, [], root);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).toBe('');
  });

  it('check-tasks.sh fails when a task has no Test_Reference (AC-5)', () => {
    const root = makeTempDir();
    writeTasks(
      root,
      '001-test',
      '- [x] Task 1\nTest_Reference: src/app/core/x.test.ts\n\n- [x] Task 2\n',
    );

    const result = runScript(CHECK_TASKS, [], root);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Error: Missing Test_Reference');
    expect(result.stderr).toContain('Task 2');
  });
});
