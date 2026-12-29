<script lang="ts">
  import LabelChip from '#lib/shared/labels/LabelChip.svelte';
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Table from '#lib/shared/components/ui/table/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { formatDate, formatDateTime } from '#lib/shared/format.ts';
  import { PRIORITIES_SHOWN } from './fields.ts';
  import StatusText from './StatusText.svelte';
  import type { ListQuery, SortField } from './ticketApi.ts';

  type Props = {
    tickets: Schemas['ListedTicket'][];
    sort: SortField;
    order: NonNullable<ListQuery['order']>;
    onSort: (field: SortField) => void;
    /** Given for the trash, whose tickets can be restored. */
    onRestore?: ((key: string) => void) | undefined;
  };

  const { tickets, sort, order, onSort, onRestore }: Props = $props();

  const columns: { label: string; sort?: SortField }[] = [
    { label: 'Key', sort: 'key' },
    { label: 'Summary', sort: 'title' },
    { label: 'Labels' },
    { label: 'Priority', sort: 'priority' },
    { label: 'Status', sort: 'status' },
    { label: 'Due', sort: 'dueDate' },
    { label: 'Updated', sort: 'updatedAt' },
  ];

  const ariaSort = (field: SortField | undefined) => {
    if (field !== sort) return undefined;

    return order === 'asc' ? 'ascending' : 'descending';
  };

  function open(key: string) {
    void goto(resolve('/(app)/(tickets)/tickets/[key]', { key }));
  }
</script>

<div class="rounded-lg border bg-card">
  <Table.Root>
    <Table.Header>
      <Table.Row>
        {#each columns as column (column.label)}
          <Table.Head
            aria-sort={ariaSort(column.sort)}
            class={column.sort === 'title' ? 'w-full' : ''}
          >
            {#if column.sort}
              <button
                type="button"
                class="flex items-center gap-1 text-xs font-bold text-muted-foreground uppercase hover:text-foreground"
                onclick={() => {
                  if (column.sort) onSort(column.sort);
                }}
              >
                {column.label}
                {#if sort === column.sort}
                  {#if order === 'asc'}
                    <ArrowUp class="size-3" aria-hidden="true" />
                  {:else}
                    <ArrowDown class="size-3" aria-hidden="true" />
                  {/if}
                {/if}
              </button>
            {:else}
              <span class="text-xs font-bold text-muted-foreground uppercase">{column.label}</span>
            {/if}
          </Table.Head>
        {/each}
        {#if onRestore}
          <Table.Head><span class="sr-only">Actions</span></Table.Head>
        {/if}
      </Table.Row>
    </Table.Header>
    <Table.Body>
      {#each tickets as ticket (ticket.key)}
        <!-- The key is a link for keyboard users; the row is a wider target for the mouse. -->
        <Table.Row
          class="cursor-pointer"
          onclick={(event: MouseEvent) => {
            // The link opens itself. Stopping its click here would make the browser load the page anew.
            if (!(event.target as Element).closest('a')) open(ticket.key);
          }}
        >
          <Table.Cell class="whitespace-nowrap">
            <a
              href={resolve('/(app)/(tickets)/tickets/[key]', { key: ticket.key })}
              class="text-muted-foreground hover:underline"
            >
              {ticket.key}
            </a>
          </Table.Cell>
          <Table.Cell class="max-w-0 min-w-48 truncate">{ticket.title}</Table.Cell>
          <Table.Cell>
            <span class="flex gap-1">
              {#each ticket.labels as label (label)}
                <LabelChip {label} of={ticket.key} />
              {/each}
            </span>
          </Table.Cell>
          <Table.Cell class={PRIORITIES_SHOWN[ticket.priority].color}>
            {PRIORITIES_SHOWN[ticket.priority].label}
          </Table.Cell>
          <Table.Cell><StatusText status={ticket.status} /></Table.Cell>
          <Table.Cell class="whitespace-nowrap">
            {ticket.dueDate ? formatDate(ticket.dueDate) : ''}
          </Table.Cell>
          <Table.Cell class="whitespace-nowrap text-muted-foreground">
            {formatDateTime(ticket.updatedAt)}
          </Table.Cell>
          {#if onRestore}
            <Table.Cell>
              <Button
                size="sm"
                variant="outline"
                onclick={(event: MouseEvent) => {
                  event.stopPropagation();
                  onRestore(ticket.key);
                }}
              >
                Restore
              </Button>
            </Table.Cell>
          {/if}
        </Table.Row>
      {/each}
    </Table.Body>
  </Table.Root>
</div>
