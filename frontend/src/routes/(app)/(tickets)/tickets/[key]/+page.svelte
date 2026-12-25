<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { projectStore } from '#lib/features/projects/index.ts';
  import { TicketDialog } from '#lib/features/tickets/index.ts';
  import { ticketView } from '#lib/shared/navigation/ticketView.svelte.ts';
  import type { PageProps } from './$types';

  const { params }: PageProps = $props();

  const key = $derived(params.key.toUpperCase());

  // The board or list behind the popup shows the ticket's own project. The waiting list spans them
  // all, so opening a ticket from it leaves the chosen project alone.
  $effect(() => {
    if (ticketView.last === '/(app)/(tickets)/waiting') return;
    const prefix = key.split('-')[0];
    if (projectStore.active.some((project) => project.key === prefix)) {
      projectStore.select(prefix ?? '');
    }
  });
</script>

<!-- Not before the projects are known, or an archived ticket would at first look editable. -->
{#if projectStore.isLoaded || projectStore.error}
  {#key key}
    <TicketDialog
      ticketKey={key}
      isArchived={(ticketKey: string) => projectStore.isArchivedTicket(ticketKey)}
      onClose={() => goto(resolve(ticketView.last))}
    />
  {/key}
{/if}
