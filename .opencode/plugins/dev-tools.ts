import { Plugin } from '@opencode/plugin';
import { execFile, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';

// Чистые проверки безопасности вынесены в модуль без рантайм-зависимостей,
// чтобы их можно было проверить мета-тестами (спека 26, AC-1).
import {
  GIT_FORBIDDEN_ARGS,
  asStringArray,
  isSafeArg,
  resolveInsideProject,
  truncate,
} from '../../packages/sdd-kit/src/dev-tools-guard.mjs';
import { isValidSpecDirName } from '../../packages/sdd-kit/src/spec-parse.mjs';

const MAX_BUFFER = 10 * 1024 * 1024;
const GIT_TIMEOUT_MS = 60_000;
const NPM_TIMEOUT_MS = 600_000;
const PARSE_LOG_MAX_INPUT = 200_000;

const GIT_SUBCOMMANDS = [
  'status',
  'diff',
  'log',
  'show',
  'blame',
  'ls-files',
  'rev-parse',
  'grep',
  'add',
  'rm',
  'branch',
  'stash',
] as const;

const NPM_SCRIPTS = [
  'spec:check',
  'sdd:gate',
  'lint',
  'lint:fix',
  'test',
  'test:ci',
  'test:sdd',
  'test:count',
  'specs:index',
  'traceability',
  'build',
  'format',
  'format:check',
  'e2e',
  'verify',
  'mutation',
] as const;

// Scripts that may take positional arguments forwarded to the underlying tool.
const NPM_SCRIPTS_WITH_ARGS = new Set(['test', 'test:ci', 'lint', 'format', 'format:check']);

function formatResult(command: string, code: number, stdout: string, stderr: string): string {
  const out = [stdout.trim(), stderr.trim()].filter(Boolean).join('\n');
  return truncate(`$ ${command}\nexit ${code}\n${out || '(no output)'}`);
}

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

function runFile(cmd: string, args: string[], cwd: string, timeout: number): Promise<RunResult> {
  return new Promise((resolve_) => {
    execFile(
      cmd,
      args,
      { cwd, timeout, maxBuffer: MAX_BUFFER, windowsHide: true, encoding: 'utf8' },
      (error, stdout, stderr) => {
        const err = error as (Error & { code?: unknown }) | null;
        const code = err && typeof err.code === 'number' ? err.code : err ? 1 : 0;
        resolve_({ code, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') });
      },
    );
  });
}

// Same as runFile, but feeds `input` to the child's stdin (no shell, no pipes).
function runWithInput(
  cmd: string,
  args: string[],
  cwd: string,
  input: string,
  timeout: number,
): Promise<RunResult> {
  return new Promise((resolve_) => {
    const child = spawn(cmd, args, { cwd, windowsHide: true });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (code: number, extra = '') => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve_({ code, stdout, stderr: stderr + extra });
    };
    const timer = setTimeout(() => {
      child.kill();
      finish(1, '\n[parse_log] timed out');
    }, timeout);
    child.stdout?.on('data', (d) => {
      if (stdout.length < MAX_BUFFER) stdout += String(d);
    });
    child.stderr?.on('data', (d) => {
      if (stderr.length < MAX_BUFFER) stderr += String(d);
    });
    child.stdin?.on('error', () => {
      /* ignore EPIPE when the child exits before reading stdin */
    });
    child.on('error', (err) => finish(1, `\n${String(err)}`));
    child.on('close', (code) => finish(typeof code === 'number' ? code : 1));
    child.stdin?.end(input, 'utf8');
  });
}

function findOnPath(names: string[], extraDirs: string[] = []): string | null {
  const dirs = [...extraDirs, ...(process.env.PATH ?? '').split(delimiter).filter(Boolean)];
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = join(dir, name);
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

interface Runner {
  cmd: string;
  prefix: string[];
}

// OpenCode runs on Bun, so process.execPath is opencode.exe, not node.exe.
// Resolve the real tools from PATH and run .cmd wrappers through cmd.exe.
function resolveNodeRunner(): Runner | null {
  const nodeExe = findOnPath(['node.exe', 'node']);
  return nodeExe ? { cmd: nodeExe, prefix: [] } : null;
}

function resolveNpmRunner(): Runner {
  const nodeExe = findOnPath(['node.exe', 'node']);
  if (nodeExe) {
    const cli = join(dirname(nodeExe), 'node_modules', 'npm', 'bin', 'npm-cli.js');
    if (existsSync(cli)) return { cmd: nodeExe, prefix: [cli] };
  }
  const npmCmd = findOnPath(['npm.cmd', 'npm']);
  if (npmCmd) {
    if (/\.(cmd|bat)$/i.test(npmCmd)) return { cmd: 'cmd.exe', prefix: ['/d', '/s', '/c', npmCmd] };
    return { cmd: npmCmd, prefix: [] };
  }
  return { cmd: 'npm', prefix: [] };
}

// Local project binaries (ng, prettier, ...) live in node_modules/.bin, not in PATH.
function resolveCmdRunner(name: string, cwd: string): Runner {
  const found = findOnPath(
    [`${name}.cmd`, `${name}.exe`, name],
    [join(cwd, 'node_modules', '.bin')],
  );
  if (found) {
    if (/\.(cmd|bat)$/i.test(found)) return { cmd: 'cmd.exe', prefix: ['/d', '/s', '/c', found] };
    return { cmd: found, prefix: [] };
  }
  return { cmd: name, prefix: [] };
}

export default Plugin.define({
  id: 'dev-tools',
  async setup(ctx) {
    const cwd = resolve(ctx.location.directory);

    // Tools check their own `dev_tools` action, not `shell`: SDD agents deny
    // shell entirely (no allow rules), so these tools must not be gated by it.
    async function assertPermission(
      context: { sessionID: string; agent: string; messageID: string; id: string },
      command: string,
    ): Promise<void> {
      await ctx.permission.assert({
        sessionID: context.sessionID,
        agent: context.agent,
        source: { type: 'tool', messageID: context.messageID, id: context.id },
        action: 'dev_tools',
        resources: [command],
        save: [command],
      });
    }

    await ctx.tool.transform((editor) => {
      editor.add({
        name: 'git_op',
        description:
          'Run a git command without a shell (safe alternative to `shell` with git). ' +
          'Allowed subcommands: status, diff, log, show, blame, ls-files, rev-parse, grep, add, rm, branch, stash. ' +
          'Pass subcommand options as an array in `args`, e.g. {"subcommand":"diff","args":["--stat"]}. ' +
          'Destructive git subcommands (commit, push, reset, checkout, rebase) are not available here.',
        input: {
          type: 'object',
          properties: {
            subcommand: {
              type: 'string',
              enum: [...GIT_SUBCOMMANDS],
              description: 'Git subcommand to run.',
            },
            args: {
              type: 'array',
              items: { type: 'string' },
              description:
                'Arguments passed after the subcommand, e.g. ["--stat"] or ["--", "src/app"].',
            },
          },
          required: ['subcommand'],
          additionalProperties: false,
        },
        options: { codemode: false },
        execute: async (input, context) => {
          const subcommand = String((input as { subcommand?: unknown }).subcommand ?? '');
          if (!(GIT_SUBCOMMANDS as readonly string[]).includes(subcommand)) {
            return { content: `Unknown git subcommand: ${subcommand}` };
          }
          const args = asStringArray((input as { args?: unknown }).args);
          const bad = args.find((arg) => GIT_FORBIDDEN_ARGS.some((re) => re.test(arg)));
          if (bad !== undefined) {
            return { content: `Argument not allowed in git_op: ${bad}` };
          }

          const command = `git ${subcommand}${args.length ? ' ' + args.join(' ') : ''}`.trim();
          await assertPermission(context, command);

          const res = await runFile('git', [subcommand, ...args], cwd, GIT_TIMEOUT_MS);
          return { content: formatResult(command, res.code, res.stdout, res.stderr) };
        },
      });

      editor.add({
        name: 'npm_run',
        description:
          'Run an allowed npm script from package.json without a shell (safe alternative to `shell` with npm). ' +
          'Allowed scripts: spec:check, sdd:gate, lint, lint:fix, test, test:ci, test:count, build, format, format:check, e2e, verify, mutation. ' +
          'For test/test:ci/lint/format you may pass project-relative paths in `paths` to narrow the run.',
        input: {
          type: 'object',
          properties: {
            script: {
              type: 'string',
              enum: [...NPM_SCRIPTS],
              description: 'npm script name to run.',
            },
            paths: {
              type: 'array',
              items: { type: 'string' },
              description:
                'Project-relative file paths or globs to forward to the script (only for test, test:ci, lint, format, format:check).',
            },
          },
          required: ['script'],
          additionalProperties: false,
        },
        options: { codemode: false },
        execute: async (input, context) => {
          const script = String((input as { script?: unknown }).script ?? '');
          if (!(NPM_SCRIPTS as readonly string[]).includes(script)) {
            return { content: `npm script not allowed: ${script}` };
          }

          let scripts: Record<string, string>;
          try {
            scripts = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')).scripts ?? {};
          } catch {
            scripts = {};
          }
          if (!(script in scripts)) {
            return {
              content: `npm script "${script}" is not defined in package.json. Defined: ${Object.keys(scripts).join(', ')}`,
            };
          }

          const paths = asStringArray((input as { paths?: unknown }).paths);
          const forwarded: string[] = [];
          if (paths.length > 0) {
            if (!NPM_SCRIPTS_WITH_ARGS.has(script)) {
              return {
                content: `npm script "${script}" does not accept paths. Run it without them.`,
              };
            }
            for (const rel of paths) {
              if (!isSafeArg(rel)) {
                return { content: `Path not allowed in npm_run: ${rel}` };
              }
              if (resolveInsideProject(cwd, rel) === null) {
                return { content: `Path escapes the project directory: ${rel}` };
              }
              forwarded.push(rel);
            }
          }

          const command = `npm run ${script}${forwarded.length ? ' -- ' + forwarded.join(' ') : ''}`;
          await assertPermission(context, command);

          const args = ['run', script, ...(forwarded.length ? ['--', ...forwarded] : [])];
          const runner = resolveNpmRunner();
          const res = await runFile(runner.cmd, [...runner.prefix, ...args], cwd, NPM_TIMEOUT_MS);
          return { content: formatResult(command, res.code, res.stdout, res.stderr) };
        },
      });

      editor.add({
        name: 'ng_test',
        description:
          'Run Angular unit tests (vitest) for specific files without a shell. ' +
          'Equivalent to `ng test --no-watch --include=<file>`. Pass project-relative paths or globs in `files`.',
        input: {
          type: 'object',
          properties: {
            files: {
              type: 'array',
              items: { type: 'string' },
              description:
                'Project-relative test file paths or globs, e.g. ["apps/web/src/app/app.spec.ts"].',
            },
          },
          required: ['files'],
          additionalProperties: false,
        },
        options: { codemode: false },
        execute: async (input, context) => {
          const files = asStringArray((input as { files?: unknown }).files);
          if (files.length === 0) {
            return { content: 'ng_test requires at least one file path.' };
          }
          for (const rel of files) {
            if (!isSafeArg(rel)) {
              return { content: `Path not allowed in ng_test: ${rel}` };
            }
            if (resolveInsideProject(cwd, rel) === null) {
              return { content: `Path escapes the project directory: ${rel}` };
            }
          }

          const command = `ng test --no-watch --include=${files.join(',')}`;
          await assertPermission(context, command);

          const runner = resolveCmdRunner('ng', cwd);
          const args = ['test', '--no-watch', '--include', files.join(',')];
          const res = await runFile(runner.cmd, [...runner.prefix, ...args], cwd, NPM_TIMEOUT_MS);
          return { content: formatResult(command, res.code, res.stdout, res.stderr) };
        },
      });

      editor.add({
        name: 'format_paths',
        description:
          'Run prettier on specific project-relative paths without a shell. ' +
          'Use check=true to only verify formatting (like `npm run format:check` for a subset).',
        input: {
          type: 'object',
          properties: {
            paths: {
              type: 'array',
              items: { type: 'string' },
              description: 'Project-relative file paths or globs to format or check.',
            },
            check: {
              type: 'boolean',
              description:
                'If true, only check formatting (prettier --check); otherwise write (prettier --write).',
            },
          },
          required: ['paths'],
          additionalProperties: false,
        },
        options: { codemode: false },
        execute: async (input, context) => {
          const paths = asStringArray((input as { paths?: unknown }).paths);
          const check = Boolean((input as { check?: unknown }).check);
          if (paths.length === 0) {
            return { content: 'format_paths requires at least one path.' };
          }
          for (const rel of paths) {
            if (!isSafeArg(rel)) {
              return { content: `Path not allowed in format_paths: ${rel}` };
            }
            if (resolveInsideProject(cwd, rel) === null) {
              return { content: `Path escapes the project directory: ${rel}` };
            }
          }

          const flag = check ? '--check' : '--write';
          const command = `npx prettier ${flag} ${paths.join(' ')}`;
          await assertPermission(context, command);

          const runner = resolveCmdRunner('npx', cwd);
          const res = await runFile(
            runner.cmd,
            [...runner.prefix, 'prettier', flag, ...paths],
            cwd,
            NPM_TIMEOUT_MS,
          );
          return { content: formatResult(command, res.code, res.stdout, res.stderr) };
        },
      });

      editor.add({
        name: 'node_check',
        description:
          'Syntax-check a project-relative .mjs/.js/.ts script without running it (`node --check`). ' +
          'Useful to validate a script before executing it via npm_run.',
        input: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description: 'Project-relative path to the script to check.',
            },
          },
          required: ['path'],
          additionalProperties: false,
        },
        options: { codemode: false },
        execute: async (input, context) => {
          const rel = String((input as { path?: unknown }).path ?? '');
          if (!isSafeArg(rel)) {
            return { content: `Path not allowed in node_check: ${rel}` };
          }
          if (resolveInsideProject(cwd, rel) === null) {
            return { content: `Path escapes the project directory: ${rel}` };
          }

          const command = `node --check ${rel}`;
          await assertPermission(context, command);

          const runner = resolveNodeRunner();
          if (!runner) return { content: 'node.exe not found in PATH' };
          const res = await runFile(
            runner.cmd,
            [...runner.prefix, '--check', rel],
            cwd,
            GIT_TIMEOUT_MS,
          );
          return { content: formatResult(command, res.code, res.stdout, res.stderr) };
        },
      });

      editor.add({
        name: 'parse_log',
        description:
          'Extract the key error from a test log (stack trace, error line or screenshot path) ' +
          'using packages/sdd-kit/src/cloudflare-error-parser.mjs, without a shell or pipes. ' +
          'Pass either `path` (project-relative log file) or `text` (raw log content).',
        input: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description: 'Project-relative path to a log file to parse.',
            },
            text: {
              type: 'string',
              description: 'Raw log text to parse (alternative to path).',
            },
          },
          additionalProperties: false,
        },
        options: { codemode: false },
        execute: async (input, context) => {
          const rel = String((input as { path?: unknown }).path ?? '');
          const text = (input as { text?: unknown }).text;
          const hasPath = rel.length > 0;
          const hasText = typeof text === 'string' && text.length > 0;
          if (hasPath === hasText) {
            return { content: 'parse_log requires exactly one of `path` or `text`.' };
          }

          const script = join(cwd, 'packages', 'sdd-kit', 'src', 'cloudflare-error-parser.mjs');
          if (!existsSync(script)) {
            return {
              content: 'Parser script not found: packages/sdd-kit/src/cloudflare-error-parser.mjs',
            };
          }

          let command: string;
          let log: string;
          if (hasPath) {
            if (!isSafeArg(rel)) {
              return { content: `Path not allowed in parse_log: ${rel}` };
            }
            const abs = resolveInsideProject(cwd, rel);
            if (abs === null) {
              return { content: `Path escapes the project directory: ${rel}` };
            }
            await ctx.permission.assert({
              sessionID: context.sessionID,
              agent: context.agent,
              source: { type: 'tool', messageID: context.messageID, id: context.id },
              action: 'read',
              resources: [abs],
              save: [],
            });
            try {
              log = readFileSync(abs, 'utf8');
            } catch (err) {
              return { content: `Cannot read log file ${rel}: ${String(err)}` };
            }
            command = `node packages/sdd-kit/src/cloudflare-error-parser.mjs ${rel}`;
          } else {
            log = String(text);
            command = `node packages/sdd-kit/src/cloudflare-error-parser.mjs <stdin>`;
          }
          if (log.length > PARSE_LOG_MAX_INPUT) {
            return {
              content: `Log is too large (${log.length} chars, max ${PARSE_LOG_MAX_INPUT}).`,
            };
          }
          await assertPermission(context, command);

          const runner = resolveNodeRunner();
          if (!runner) return { content: 'node.exe not found in PATH' };
          const res = await runWithInput(
            runner.cmd,
            [...runner.prefix, script],
            cwd,
            log,
            GIT_TIMEOUT_MS,
          );
          return { content: formatResult(command, res.code, res.stdout, res.stderr) };
        },
      });

      editor.add({
        name: 'task_brief',
        description:
          'Generate a task brief markdown file from the spec data without a shell: ' +
          'runs packages/sdd-kit/src/task-brief.mjs and writes reports/briefs/<spec>-task-<N>.md. ' +
          'Pass the spec directory name and the task number; returns the brief path.',
        input: {
          type: 'object',
          properties: {
            spec: {
              type: 'string',
              description: 'Spec directory name, e.g. "27-agent-context-pipeline".',
            },
            task: {
              type: 'number',
              description: 'Task number from tasks.md.',
            },
            files: {
              type: 'array',
              items: { type: 'string' },
              description: 'Project-relative files the task touches (optional).',
            },
          },
          required: ['spec', 'task'],
          additionalProperties: false,
        },
        options: { codemode: false },
        execute: async (input, context) => {
          const spec = String((input as { spec?: unknown }).spec ?? '');
          const rawTask = (input as { task?: unknown }).task;
          const task = Number(rawTask);
          if (!isValidSpecDirName(spec)) {
            return { content: `Invalid spec directory name: ${spec}` };
          }
          if (!Number.isInteger(task) || task < 1) {
            return { content: `Invalid task number: ${String(rawTask)}` };
          }
          const files = asStringArray((input as { files?: unknown }).files);
          for (const rel of files) {
            if (!isSafeArg(rel)) {
              return { content: `Path not allowed in task_brief: ${rel}` };
            }
            if (resolveInsideProject(cwd, rel) === null) {
              return { content: `Path escapes the project directory: ${rel}` };
            }
          }

          const script = join(cwd, 'packages', 'sdd-kit', 'src', 'task-brief.mjs');
          if (!existsSync(script)) {
            return { content: 'Brief generator not found: packages/sdd-kit/src/task-brief.mjs' };
          }

          const args = ['--spec', spec, '--task', String(task)];
          if (files.length > 0) {
            args.push('--files', files.join(','));
          }
          const command = `node packages/sdd-kit/src/task-brief.mjs ${args.join(' ')}`;
          await assertPermission(context, command);

          const runner = resolveNodeRunner();
          if (!runner) return { content: 'node.exe not found in PATH' };
          const res = await runFile(
            runner.cmd,
            [...runner.prefix, script, ...args],
            cwd,
            GIT_TIMEOUT_MS,
          );
          return { content: formatResult(command, res.code, res.stdout, res.stderr) };
        },
      });
    });
  },
});
