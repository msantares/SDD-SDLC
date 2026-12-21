import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  cacheDir: '../../node_modules/.vite/sdd-kit',
  test: {
    environment: 'node',
    include: ['tests/**/*.spec.ts'],
  },
});
