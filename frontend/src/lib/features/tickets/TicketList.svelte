<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { createResource, keepFresh } from '#lib/shared/api/resource.svelte.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import CreateTicketDialog from './CreateTicketDialog.svelte';
  import { listTickets, restoreTicket, type ListQuery, type SortField } from './ticketApi.ts';
  import { filterTickets } from './ticketFilter.ts';
  import TicketFilters from './TicketFilters.svelte';
  import TicketTable from './TicketTable.svelte';

  type Props = { projectKey: string; projectName: string };

  const { projectKey, projectName }: Props = $props();

  let text = $state('');
  let statuses = $state<Schemas['TicketStatus'][]>([]);
  let selectedLabels = $state<string[]>([]);
  let trash = $state(false);
  let sort = $state<SortField>('updatedAt');
  let order = $state<NonNullable<ListQuery['order']>>('desc');
  let isCreating = $state(false);

  const tickets = createResource(() =>
    listTickets({
      project: projectKey,
      sort,
      order,
      trash: trash ? 'true' : 'false',
      ...(text && { text }),
    }),
  );
  keepFresh(tickets.refresh);

  const shown = $derived(
    tickets.data && filterTickets(tickets.data, { statuses, labels: selectedLabels }),
  );
  const isFiltered = $derived(Boolean(text || statuses.length || selectedLabels.length));

  function sortBy(field: SortField) {
    if (field === sort) {
      order = order === 'asc' ? 'desc' : 'asc';
      return;
    }
    sort = field;
    order = field === 'updatedAt' || field === 'priority' ? 'desc' : 'asc';
  }

  async function restore(key: string) {
    await attempt(() => restoreTicket(key));
    await tickets.refresh();
  }
</script>

<div class="space-y-3">
  <p class="text-xs text-muted-foreground">Projects / {projectName}</p>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <h1 class="text-2xl font-bold">{trash ? 'Trash' : 'Tickets'}</h1>
    <Button onclick={() => (isCreating = true)}>
      <Plus aria-hidden="true" /> Create ticket
    </Button>
  </div>

  <TicketFilters bind:text bind:statuses bind:selectedLabels bind:trash {projectKey} />

  {#if tickets.error}
    <p role="alert" class="text-sm text-destructive">{tickets.error}</p>
  {/if}

  {#if shown?.length}
    <TicketTable
      tickets={shown}
      {sort}
      {order}
      onSort={sortBy}
      onRestore={trash ? restore : undefined}
    />
  {:else if shown}
    <p class="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">
      {#if isFiltered}
        No tickets match.
      {:else}
        {trash ? 'The trash is empty.' : 'No tickets yet.'}
      {/if}
    </p>
  {/if}
</div>

<CreateTicketDialog bind:open={isCreating} {projectKey} />
