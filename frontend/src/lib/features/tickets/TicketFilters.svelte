<script lang="ts">
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import LabelChip from '#lib/shared/labels/LabelChip.svelte';
  import { STATUSES } from './fields.ts';
  import FilterMenu from './FilterMenu.svelte';
  import StatusText from './StatusText.svelte';

  type Props = {
    text: string;
    statuses: Schemas['TicketStatus'][];
    selectedLabels: string[];
    trash: boolean;
    /** The project's labels, which can be ticked. */
    labels: string[];
    projectKey: string;
  };

  let {
    text = $bindable(),
    statuses = $bindable(),
    selectedLabels = $bindable(),
    trash = $bindable(),
    labels,
    projectKey,
  }: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-2">
  <Input
    type="search"
    bind:value={text}
    placeholder="Search tickets"
    aria-label="Search tickets"
    class="w-full sm:w-56"
  />
  <FilterMenu name="Status" options={STATUSES} bind:selected={statuses}>
    {#snippet option(status)}
      <StatusText {status} />
    {/snippet}
  </FilterMenu>
  <FilterMenu
    name="Label"
    options={labels}
    bind:selected={selectedLabels}
    emptyText="No labels in this project"
  >
    {#snippet option(label)}
      <LabelChip {label} of={projectKey} />
    {/snippet}
  </FilterMenu>
  <Button
    variant={trash ? 'default' : 'outline'}
    aria-pressed={trash}
    onclick={() => (trash = !trash)}
  >
    <Trash2 aria-hidden="true" /> Trash
  </Button>
</div>
