<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { createResource, keepFresh } from '#lib/shared/api/resource.svelte.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import CreateTicketDialog from './CreateTicketDialog.svelte';
  import { listTickets, restoreTicket, type ListQuery, type SortField } from './ticketApi.ts';
  import TicketFilters from './TicketFilters.svelte';
  import TicketTable from './TicketTable.svelte';

  type Props = { projectKey: string; projectName: string };

  const { projectKey, projectName }: Props = $props();

  let text = $state('');
  let status = $state<Schemas['TicketStatus'] | ''>('');
  let label = $state('');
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
      ...(status && { status }),
      ...(label && { label }),
      ...(text && { text }),
    }),
  );
  keepFresh(tickets.refresh);

  // The label filter offers every label in use, whatever is filtered out right now.
  const everything = createResource(() =>
    listTickets({ project: projectKey, trash: trash ? 'true' : 'false' }),
  );
  keepFresh(everything.refresh);
  const labels = $derived(
    [...new Set([...(everything.data ?? []).flatMap((ticket) => ticket.labels), label])]
      .filter(Boolean)
      .sort(),
  );

  const isFiltered = $derived(Boolean(text || status || label));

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
    await Promise.all([tickets.refresh(), everything.refresh()]);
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

  <TicketFilters bind:text bind:status bind:label bind:trash {labels} />

  {#if tickets.error}
    <p role="alert" class="text-sm text-destructive">{tickets.error}</p>
  {/if}

  {#if tickets.data?.length}
    <TicketTable
      tickets={tickets.data}
      {sort}
      {order}
      onSort={sortBy}
      onRestore={trash ? restore : undefined}
    />
  {:else if tickets.data}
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
