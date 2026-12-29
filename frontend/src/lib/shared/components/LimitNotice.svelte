<script lang="ts">
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import type { Snippet } from 'svelte';

  type Props = { isFull: boolean; children: Snippet };

  const { isFull, children }: Props = $props();

  const Icon = $derived(isFull ? CircleAlert : TriangleAlert);
</script>

<div
  role="status"
  class="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm {isFull
    ? 'border-destructive/60 bg-destructive/10 text-destructive'
    : 'border-amber-400/60 bg-amber-400/5 text-amber-300'}"
>
  <Icon class="size-4 shrink-0" aria-hidden="true" />
  <p>{@render children()}</p>
</div>
