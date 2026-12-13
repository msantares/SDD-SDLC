import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/app/core/**/*.spec.ts'],
    setupFiles: ['src/test-setup.stryker.ts'],
  },
});
