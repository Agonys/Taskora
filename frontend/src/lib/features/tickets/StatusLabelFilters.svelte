<!-- The status and label filters, for the board and the list. -->
<script lang="ts">
  import type { Schemas } from '#lib/shared/api/client.ts';
  import LabelChip from '#lib/shared/labels/LabelChip.svelte';
  import { labelStore } from '#lib/shared/labels/labelStore.svelte.ts';
  import { STATUSES } from './fields.ts';
  import FilterMenu from './FilterMenu.svelte';
  import StatusText from './StatusText.svelte';

  type Props = {
    statuses: Schemas['TicketStatus'][];
    selectedLabels: string[];
    projectKey: string;
  };

  let { statuses = $bindable(), selectedLabels = $bindable(), projectKey }: Props = $props();

  const labels = $derived(labelStore.inProject(projectKey).map((entry) => entry.name));
  // A renamed or deleted label would leave the filter on a name that isn't offered.
  $effect(() => {
    if (!labelStore.isLoaded || selectedLabels.every((label) => labels.includes(label))) return;
    selectedLabels = selectedLabels.filter((label) => labels.includes(label));
  });
</script>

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
