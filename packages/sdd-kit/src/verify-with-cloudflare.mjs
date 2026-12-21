import { execSync } from 'child_process';

const commands = [
  'npm run spec:check',
  'npm run sdd:gate',
  'npm run lint',
  'npm run test:ci',
  'npm run test:sdd',
  'npm run build',
  'npm run e2e',
];

for (const cmd of commands) {
  try {
    if (cmd === 'npm run e2e') {
      const output = execSync(cmd, {
        stdio: 'pipe',
        encoding: 'utf8',
        maxBuffer: 1024 * 1024 * 10,
      });
      process.stdout.write(output);
    } else {
      execSync(cmd, { stdio: 'inherit' });
    }
  } catch (err) {
    if (cmd === 'npm run e2e') {
      console.log('\n--- E2E failed. Parsing logs for errors... ---');
      try {
        execSync(`node packages/sdd-kit/src/cloudflare-error-parser.mjs`, {
          input: err.stdout || '',
          stdio: 'inherit',
        });
      } catch (e) {
        console.error('Error running parser:', e.message);
      }
    }
    process.exit(1);
  }
}
