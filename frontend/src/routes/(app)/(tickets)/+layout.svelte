<!-- The board or list stays in place behind the ticket popup, with its search and filters. -->
<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { projectStore } from '#lib/features/projects/index.ts';
  import { TicketBoard, TicketList, WaitingList } from '#lib/features/tickets/index.ts';
  import { ticketView } from '#lib/shared/navigation/ticketView.svelte.ts';
  import type { LayoutProps } from './$types';

  const { children }: LayoutProps = $props();

  $effect.pre(() => {
    ticketView.remember(page.route.id);
  });

  const View = $derived(ticketView.last === '/(app)/(tickets)/list' ? TicketList : TicketBoard);
</script>

{#if ticketView.last === '/(app)/(tickets)/waiting'}
  <WaitingList />
{:else if projectStore.current}
  {#key projectStore.current.key}
    <View projectKey={projectStore.current.key} projectName={projectStore.current.name} />
  {/key}
{:else if projectStore.isLoaded}
  <h1 class="text-2xl font-bold">No project yet</h1>
  <p class="mt-2 text-sm text-muted-foreground">
    <a href={resolve('/(app)/projects')} class="text-primary underline hover:text-primary/80">
      Create one
    </a> first.
  </p>
{:else}
  <p class="text-sm text-muted-foreground">{projectStore.error ?? 'Loading…'}</p>
{/if}

{@render children()}
