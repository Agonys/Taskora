<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import { createResource, keepFresh } from '#lib/shared/api/resource.svelte.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import BoardColumn from './BoardColumn.svelte';
  import { createBoardMoves } from './boardMoves.svelte.ts';
  import CreateTicketDialog from './CreateTicketDialog.svelte';
  import { STATUSES } from './fields.ts';
  import { listTickets } from './ticketApi.ts';

  type Props = { projectKey: string; projectName: string };

  const { projectKey, projectName }: Props = $props();

  let text = $state('');
  let isCreating = $state(false);

  const tickets = createResource(() =>
    listTickets({ project: projectKey, sort: 'priority', order: 'desc', ...(text && { text }) }),
  );
  keepFresh(tickets.refresh);

  const board = createBoardMoves(() => tickets.data ?? [], tickets.refresh);
</script>

<div class="flex h-full flex-col gap-3">
  <p class="text-xs text-muted-foreground">Projects / {projectName}</p>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <h1 class="text-2xl font-bold">{projectName} board</h1>
    <Button onclick={() => (isCreating = true)}>
      <Plus aria-hidden="true" /> Create ticket
    </Button>
  </div>

  <Input
    type="search"
    bind:value={text}
    placeholder="Search this board"
    aria-label="Search this board"
    class="w-full sm:w-56"
  />

  {#if tickets.error}
    <p role="alert" class="text-sm text-destructive">{tickets.error}</p>
  {/if}

  {#if tickets.data}
    <!-- Takes the space left and scrolls both ways, under the columns' own headers. The columns
      are all as tall as the longest one, or the space. -->
    <div
      class="grid min-h-60 flex-1 scroll-pt-12 auto-cols-[350px] grid-flow-col gap-3 overflow-auto"
    >
      {#each STATUSES as status (status)}
        <BoardColumn {status} {board} />
      {/each}
    </div>
  {:else if !tickets.error}
    <p class="text-sm text-muted-foreground">Loading…</p>
  {/if}
</div>

<CreateTicketDialog bind:open={isCreating} {projectKey} />
