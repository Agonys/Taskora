<script lang="ts">
  import { renderMarkdown } from './markdown.ts';

  type Props = { source: string };

  const { source }: Props = $props();

  const html = $derived(renderMarkdown(source));
</script>

<div class="markdown">
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitised in markdown.ts -->
  {@html html}
</div>
