import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '');

  return {
    plugins: [
      tailwindcss(),
      sveltekit({
        compilerOptions: {
          // Libraries may still use the old syntax.
          runes: ({ filename }) => (filename.includes('node_modules') ? undefined : true),
        },
        // A single-page app: NestJS serves this file for every path it doesn't know.
        adapter: adapter({ fallback: 'index.html' }),
      }),
    ],
    server: {
      // The logo lives in the repository's `assets/`.
      fs: { allow: ['../assets'] },
      proxy: { '/api': env['BACKEND_URL'] ?? 'http://127.0.0.1:3000' },
    },
  };
});
