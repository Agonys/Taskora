<script lang="ts">
  import { resolve } from '$app/paths';
  import { LabelsPage } from '#lib/features/labels/index.ts';
  import { projectStore } from '#lib/features/projects/index.ts';
</script>

{#if projectStore.current}
  {#key projectStore.current.key}
    <LabelsPage projectKey={projectStore.current.key} projectName={projectStore.current.name} />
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
