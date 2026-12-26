<!-- The view stays in place behind the ticket popup, with its search and filters. -->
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

  const VIEWS = {
    '/(app)/(tickets)/board': TicketBoard,
    '/(app)/(tickets)/list': TicketList,
    '/(app)/(tickets)/waiting': WaitingList,
  };
  const View = $derived(VIEWS[ticketView.last]);
</script>

{#if projectStore.current}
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
