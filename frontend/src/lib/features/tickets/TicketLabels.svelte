<script lang="ts">
  import X from '@lucide/svelte/icons/x';
  import LabelChip from '#lib/shared/labels/LabelChip.svelte';
  import { labelStore } from '#lib/shared/labels/labelStore.svelte.ts';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import LabelInput from './LabelInput.svelte';

  type Props = {
    ticketKey: string;
    labels: string[];
    isTrashed: boolean;
    isLocked: boolean;
    onSave: (labels: string[]) => Promise<boolean>;
  };

  const { ticketKey, labels, isTrashed, isLocked, onSave }: Props = $props();

  const projectKey = $derived(ticketKey.split('-')[0] ?? ticketKey);

  let typed = $state('');

  async function save(changed: string[]) {
    await onSave(changed);
    // A new label gets its color.
    await labelStore.refresh();
  }

  async function add(added: string[]) {
    await save([...labels, ...added]);
  }
</script>

<div class="space-y-1.5">
  <Label for="ticket-label">Labels</Label>
  {#if labels.length > 0}
    <ul class="flex flex-wrap gap-1.5">
      {#each labels as label (label)}
        <li class="flex items-center gap-0.5">
          <LabelChip {label} of={ticketKey} />
          {#if !isTrashed}
            <button
              type="button"
              class="text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:hover:text-muted-foreground"
              disabled={isLocked}
              aria-label="Remove label {label}"
              onclick={() => save(labels.filter((other) => other !== label))}
            >
              <X class="size-3" aria-hidden="true" />
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  <LabelInput
    id="ticket-label"
    {projectKey}
    chosen={labels}
    bind:typed
    disabled={isTrashed || isLocked}
    onAdd={add}
  />
</div>
