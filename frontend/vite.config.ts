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
      // The object form keeps the `Host` header, which the backend compares with `Origin`. The
      // string shorthand rewrites it to the target, so that logging in is refused.
      proxy: Object.fromEntries(
        ['/api', '/mcp', '/oauth', '/.well-known'].map((path) => [
          path,
          { target: env['BACKEND_URL'] ?? 'http://127.0.0.1:3000' },
        ]),
      ),
      // As the backend does for the built page: no other page may show this one inside itself.
      headers: { 'X-Frame-Options': 'DENY' },
    },
  };
});
