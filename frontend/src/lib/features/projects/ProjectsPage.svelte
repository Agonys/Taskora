<script lang="ts">
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import * as Table from '#lib/shared/components/ui/table/index.js';
  import ProjectRow from './ProjectRow.svelte';
  import { projectStore } from './projectStore.svelte.ts';

  let name = $state('');
  let keyPrefix = $state('');

  async function create(event: SubmitEvent) {
    event.preventDefault();
    if (await projectStore.create({ name, keyPrefix })) name = keyPrefix = '';
  }
</script>

<div class="mx-auto max-w-4xl space-y-4">
  <h1 class="text-2xl font-bold">Projects</h1>

  <form onsubmit={create} class="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
    <div class="min-w-48 flex-1 space-y-1.5">
      <Label for="project-name">Name</Label>
      <Input id="project-name" bind:value={name} required />
    </div>
    <div class="w-32 space-y-1.5">
      <Label for="project-key">Key prefix</Label>
      <Input
        id="project-key"
        bind:value={keyPrefix}
        placeholder="BIL"
        maxlength={10}
        class="uppercase placeholder:normal-case"
        required
      />
    </div>
    <Button type="submit">Create project</Button>
  </form>

  {#if projectStore.error}
    <p role="alert" class="text-sm text-destructive">{projectStore.error}</p>
  {/if}

  {#if projectStore.all.length > 0}
    <div class="rounded-lg border bg-card">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Key</Table.Head>
            <Table.Head>Name</Table.Head>
            <Table.Head><span class="sr-only">Actions</span></Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each projectStore.all as project (project.key)}
            <ProjectRow {project} />
          {/each}
        </Table.Body>
      </Table.Root>
    </div>
  {:else if projectStore.isLoaded}
    <p class="text-sm text-muted-foreground">No projects yet. Create the first one above.</p>
  {/if}
</div>
