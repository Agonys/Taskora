<script lang="ts">
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import StatusLabelFilters from './StatusLabelFilters.svelte';

  type Props = {
    text: string;
    statuses: Schemas['TicketStatus'][];
    selectedLabels: string[];
    trash: boolean;
    projectKey: string;
  };

  let {
    text = $bindable(),
    statuses = $bindable(),
    selectedLabels = $bindable(),
    trash = $bindable(),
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
  <StatusLabelFilters bind:statuses bind:selectedLabels {projectKey} />
  <Button
    variant={trash ? 'default' : 'outline'}
    aria-pressed={trash}
    onclick={() => (trash = !trash)}
  >
    <Trash2 aria-hidden="true" /> Trash
  </Button>
</div>
