<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { projectStore } from '#lib/features/projects/index.ts';
  import { TicketDialog } from '#lib/features/tickets/index.ts';
  import type { PageProps } from './$types';

  const { params }: PageProps = $props();

  const key = $derived(params.key.toUpperCase());

  // The list behind the popup shows the ticket's own project.
  $effect(() => {
    const prefix = key.split('-')[0];
    if (projectStore.active.some((project) => project.key === prefix)) {
      projectStore.select(prefix ?? '');
    }
  });
</script>

{#key key}
  <TicketDialog ticketKey={key} onClose={() => goto(resolve('/(app)/(tickets)/list'))} />
{/key}
