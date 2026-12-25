<!-- The list stays in place behind the ticket popup, with its filters. -->
<script lang="ts">
  import { resolve } from '$app/paths';
  import { projectStore } from '#lib/features/projects/index.ts';
  import { TicketList } from '#lib/features/tickets/index.ts';
  import type { LayoutProps } from './$types';

  const { children }: LayoutProps = $props();
</script>

{#if projectStore.current}
  {#key projectStore.current.key}
    <TicketList projectKey={projectStore.current.key} projectName={projectStore.current.name} />
  {/key}
{:else if projectStore.isLoaded}
  <h1 class="text-2xl font-bold">Tickets</h1>
  <p class="mt-2 text-sm text-muted-foreground">
    There is no project yet. <a href={resolve('/(app)/projects')} class="text-primary underline">
      Create one
    </a> first.
  </p>
{:else}
  <p class="text-sm text-muted-foreground">{projectStore.error ?? 'Loading…'}</p>
{/if}

{@render children()}
