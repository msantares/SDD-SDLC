# Permissions and Restrictions

## Agent Permissions

### sdd-impl

- **Read-only access** to the entire repository.
- **Forbidden**: Editing any files with `*.test.ts`, `*.spec.ts`, or in the `e2e/**` directory.

### sdd-test

- **Read-only access** to the entire repository.
- **Forbidden**: Editing any files in the `apps/web/src/**` directory, except for test files (e.g., `*.test.ts`, `*.spec.ts`).

## General Restrictions

- **Dependencies & CI**: Do not modify dependency versions, the lock file, or CI configurations without a specific task.
- **Test Integrity**: Do not delete or weaken existing tests.
- **Scope**: Do not add features not requested or expand the scope beyond the "Out of Scope" section in the specification.

## Tool Restrictions

- **Shell**: The `shell` tool is strictly prohibited.
- **Dev Tools**: Only the following tools are permitted via the `dev_tools` action:
  - `git_op`
  - `npm_run`
  - `ng_test`
  - `format_paths`
  - `node_check`
  - `parse_log`
