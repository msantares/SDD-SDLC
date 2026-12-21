import { spawnSync, execSync } from 'child_process';

const result = spawnSync('npx', ['playwright', 'test'], {
  stdio: ['pipe', 'inherit', 'inherit'],
  shell: true,
});

if (result.status !== 0) {
  console.log('\n--- E2E failed. Parsing logs for errors... ---');
  try {
    execSync(`node packages/sdd-kit/src/cloudflare-error-parser.mjs`, {
      input: result.stdout,
      stdio: 'inherit',
    });
  } catch (e) {
    console.error('Error running parser:', e.message);
  }
}

process.exit(result.status);
