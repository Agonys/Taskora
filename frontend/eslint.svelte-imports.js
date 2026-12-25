import * as svelteParser from 'svelte-eslint-parser';

/**
 * The Svelte parser for `import-x/no-cycle` only. The rule looks for imports at the top of a file,
 * and in a component they sit one level down, inside `<script>`.
 */
export function parseForESLint(code, options) {
  const result = svelteParser.parseForESLint(code, options);
  const body = result.ast.body.flatMap((node) =>
    node.type === 'SvelteScriptElement' ? node.body : [node],
  );

  return { ...result, ast: { ...result.ast, body } };
}
