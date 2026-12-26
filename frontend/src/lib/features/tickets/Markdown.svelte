<script lang="ts">
  import { renderMarkdown } from './markdown.ts';
  import { referencedTickets } from './ticketReferences.svelte.ts';

  type Props = { source: string };

  const { source }: Props = $props();

  const tickets = referencedTickets();

  const html = $derived(renderMarkdown(source, tickets()));
</script>

<div class="markdown">
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitised in markdown.ts -->
  {@html html}
</div>
