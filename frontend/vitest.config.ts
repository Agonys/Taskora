import { defineConfig } from 'vitest/config';

// Apart from vite.config.ts: what is tested is plain TypeScript, without SvelteKit.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Markdown is sanitised and changed as a DOM.
    environment: 'jsdom',
    maxWorkers: 2,
  },
});
