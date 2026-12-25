<script lang="ts">
  import X from '@lucide/svelte/icons/x';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import LabelChip from './LabelChip.svelte';
  import { parseLabels } from './labels.ts';

  type Props = {
    labels: string[];
    isTrashed: boolean;
    isLocked: boolean;
    onSave: (labels: string[]) => Promise<boolean>;
  };

  const { labels, isTrashed, isLocked, onSave }: Props = $props();

  let added = $state('');

  async function add(event: SubmitEvent) {
    event.preventDefault();
    const sent = added;
    if (!parseLabels(sent).length) return;
    const worked = await onSave([...labels, ...parseLabels(sent)]);
    if (worked && added === sent) added = '';
  }
</script>

<div class="space-y-1.5">
  <Label for="ticket-label">Labels</Label>
  {#if labels.length > 0}
    <ul class="flex flex-wrap gap-1.5">
      {#each labels as label (label)}
        <li class="flex items-center gap-0.5">
          <LabelChip {label} />
          {#if !isTrashed}
            <button
              type="button"
              class="text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:hover:text-muted-foreground"
              disabled={isLocked}
              aria-label="Remove label {label}"
              onclick={() => onSave(labels.filter((other) => other !== label))}
            >
              <X class="size-3" aria-hidden="true" />
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  <form onsubmit={add}>
    <Input
      id="ticket-label"
      bind:value={added}
      disabled={isTrashed || isLocked}
      placeholder="Add a label, then Enter"
    />
  </form>
</div>
