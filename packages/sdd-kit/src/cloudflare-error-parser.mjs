#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';

/**
 * Parses test logs to extract key errors (stack traces or screenshot paths).
 * @param {string} log - The raw log content from test execution.
 * @returns {Object} - The parsed error object.
 */
export function parseLogs(log) {
  if (!log || log.trim().length === 0) {
    return { type: 'none', content: 'No logs provided.' };
  }

  // 1. Check for screenshot paths (common in Playwright/Vitest)
  const screenshotMatch = log.match(/(?:Screenshot saved at|Screenshot saved to):\s*(.*)/);
  if (screenshotMatch) {
    return {
      type: 'screenshot',
      content: screenshotMatch[1].trim(),
    };
  }

  // 2. Check for stack traces
  // This regex looks for "Error:" or "Exception:" followed by lines that look like stack traces
  // (starting with whitespace and "at ...")
  // It captures until a double newline or a newline followed by a capital letter (start of next section).
  const stackTraceMatch = log.match(
    /(?:Error|Exception):\s*([\s\S]+?)(?=\n\s*\n|\n[A-Z]|\r\n\r\n|$)/,
  );
  if (stackTraceMatch && stackTraceMatch[1].trim().length > 0) {
    const content = stackTraceMatch[1].trim();
    return {
      type: 'stacktrace',
      content: content,
    };
  }

  // 3. Fallback: Find the first line containing "Error" or "Exception"
  const lines = log.split(/\r?\n/);
  const firstErrorLine = lines.find((line) => line.includes('Error') || line.includes('Exception'));
  if (firstErrorLine) {
    return {
      type: 'error_line',
      content: firstErrorLine.trim(),
    };
  }

  return {
    type: 'none',
    content: 'No specific error found in logs.',
  };
}

/**
 * Updates tasks.md to mark tasks as [blocked] and add a Production Environment Error block.
 * @param {string} errorContent - The content of the error to add.
 */
function updateTasksMd(errorContent) {
  const tasksPath = 'specs/013-continuous-verification-cloudflare/tasks.md';
  try {
    const content = readFileSync(tasksPath, 'utf8');

    // Update [ ] to [blocked] for all pending tasks
    let updatedContent = content.replace(/- \[ \]/g, '- [blocked]');

    // Add Production Environment Error block if it doesn't exist
    if (!updatedContent.includes('## Production Environment Error')) {
      updatedContent += `\n\n## Production Environment Error\nThe following error was detected on Preview:\n${errorContent}\n`;
    } else {
      // If it exists, we could optionally update it, but for now we just ensure it's there.
    }

    writeFileSync(tasksPath, updatedContent);
    console.log(`Successfully updated ${tasksPath}`);
  } catch (err) {
    console.error(`Error updating ${tasksPath}: ${err.message}`);
  }
}

async function main() {
  let logContent = '';

  if (process.argv[2]) {
    // If a file path is provided as an argument
    try {
      logContent = readFileSync(process.argv[2], 'utf8');
    } catch (err) {
      process.stderr.write(`Error reading file ${process.argv[2]}: ${err.message}\n`);
      process.exit(1);
    }
    const result = parseLogs(logContent);
    console.log(JSON.stringify(result));

    if (result.type !== 'none') {
      updateTasksMd(result.content);
    }
  } else {
    // Read from stdin
    process.stdin.on('data', (chunk) => {
      logContent += chunk.toString();
    });
    process.stdin.on('end', () => {
      const result = parseLogs(logContent);
      console.log(JSON.stringify(result));

      if (result.type !== 'none') {
        updateTasksMd(result.content);
      }
    });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
