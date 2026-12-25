<script lang="ts">
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { formatDateTime } from '#lib/shared/format.ts';
  import { describeChange } from './describeChange.ts';

  type Props = { history: Schemas['Activity'][] };

  const { history }: Props = $props();
</script>

<ol class="space-y-1.5">
  {#each history as entry, index (index)}
    <li class="flex flex-wrap justify-between gap-x-3">
      <span class="break-words">
        <span class="font-semibold">{entry.author.name}</span>
        <span class="text-muted-foreground">({entry.author.role})</span>
        {describeChange(entry)}
      </span>
      <span class="text-xs text-muted-foreground">{formatDateTime(entry.createdAt)}</span>
    </li>
  {/each}
</ol>
