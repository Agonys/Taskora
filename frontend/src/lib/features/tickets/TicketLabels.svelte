<script lang="ts">
  import LabelChip from '#lib/shared/labels/LabelChip.svelte';
  import { labelStore } from '#lib/shared/labels/labelStore.svelte.ts';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import LabelInput from './LabelInput.svelte';
  import { createSaveQueue } from './saveQueue.ts';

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

  // What was chosen and is still being saved. A save sends the whole list, so the next one must
  // start from this and not from the ticket's, which is behind.
  let unsaved = $state.raw<string[]>();
  const shown = $derived(unsaved ?? labels);
  const queue = createSaveQueue(() => (unsaved = undefined));

  async function save(changed: string[]) {
    unsaved = changed;
    await queue(async () => {
      await onSave(changed);
      // A new label gets its color.
      await labelStore.refresh();
    });
  }

  async function add(added: string[]) {
    await save([...shown, ...added]);
  }
</script>

<div class="space-y-1.5">
  <Label for="ticket-label">Labels</Label>
  {#if shown.length > 0}
    <ul class="flex flex-wrap gap-1.5">
      {#each shown as label (label)}
        <li class="flex">
          <LabelChip
            {label}
            of={ticketKey}
            onRemove={isTrashed ? undefined : () => save(shown.filter((other) => other !== label))}
            isRemoveDisabled={isLocked}
          />
        </li>
      {/each}
    </ul>
  {/if}
  <LabelInput
    id="ticket-label"
    {projectKey}
    chosen={shown}
    bind:typed
    disabled={isTrashed || isLocked}
    onAdd={add}
  />
</div>
