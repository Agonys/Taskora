import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import boundaries from 'eslint-plugin-boundaries';
import { importX, createNodeResolver } from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist/', 'dist-openapi/', 'drizzle/']),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Nest modules are empty classes with a decorator.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'no-restricted-syntax': [
        'error',
        { selector: 'TSEnumDeclaration', message: 'Use an `as const` union instead of an enum.' },
      ],
    },
  },
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ['src/**/*.ts'],
    plugins: { 'import-x': importX },
    settings: {
      // Without these, `no-cycle` doesn't read the imported `.ts` files and finds nothing.
      ...importX.flatConfigs.typescript.settings,
      'import-x/resolver-next': [createTypeScriptImportResolver(), createNodeResolver()],
    },
    rules: {
      'import-x/no-cycle': 'error',
      'import-x/no-default-export': 'error',
    },
  },
  // A folder in `src/` is a feature, except `common/`. Others see only its module, service and
  // DTOs. Tables are private to their feature, except that another table may refer to them.
  // See CONVENTIONS.md, "Layout".
  {
    files: ['src/**/*.ts'],
    ignores: [
      'src/**/*.test.ts',
      'src/testApp.ts',
      'src/mcp/testClient.ts',
      'src/oauth/testSignIn.ts',
    ],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: true },
      'boundaries/elements': [
        { type: 'common', pattern: 'src/common' },
        { type: 'feature', pattern: 'src/*', capture: ['feature'] },
      ],
      'boundaries/files': [
        { pattern: 'src/*/*.{module,service,dto}.ts', category: 'public' },
        { pattern: 'src/*/*.schema.ts', category: 'schema' },
        { pattern: 'src/*.ts', category: 'root' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            // Anyone may use `common/`, which itself may use no feature.
            { allow: { to: { element: { type: 'common' } } } },
            // Features, and the files directly in `src/`, see a feature's public files only.
            {
              from: [{ element: { type: 'feature' } }, { file: { categories: 'root' } }],
              allow: { to: { element: { type: 'feature' }, file: { categories: 'public' } } },
            },
            // For foreign keys.
            {
              from: { file: { categories: 'schema' } },
              allow: { to: { file: { categories: 'schema' } } },
            },
            {
              from: { file: { categories: 'root' } },
              allow: { to: { file: { categories: 'root' } } },
            },
          ],
        },
      ],
    },
  },
  prettier,
);
