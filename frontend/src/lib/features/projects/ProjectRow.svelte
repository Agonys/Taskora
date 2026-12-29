<script lang="ts">
  import { Badge } from '#lib/shared/components/ui/badge/index.js';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import * as Table from '#lib/shared/components/ui/table/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import ConnectAgentDialog from './ConnectAgentDialog.svelte';
  import ProjectLookDialog from './ProjectLookDialog.svelte';
  import { projectStore } from './projectStore.svelte.ts';
  import UploadLimitsDialog from './UploadLimitsDialog.svelte';

  type Props = { project: Schemas['Project'] };

  const { project }: Props = $props();

  // `null` while not renaming.
  let newName = $state<string | null>(null);

  // Archiving locks the name, so an open form could only fail.
  $effect(() => {
    if (project.archived) newName = null;
  });

  async function rename(event: SubmitEvent) {
    event.preventDefault();
    if (newName === null) return;
    if (await projectStore.update(project.key, { name: newName })) newName = null;
  }
</script>

<Table.Row>
  <Table.Cell class="text-muted-foreground">{project.key}</Table.Cell>
  <Table.Cell class="w-full">
    {#if newName === null}
      <div class="flex items-center gap-2">
        <ProjectLookDialog {project} />
        <span>{project.name}</span>
        {#if project.archived}<Badge variant="secondary">Archived</Badge>{/if}
      </div>
    {:else}
      <form onsubmit={rename} class="flex gap-2">
        <Input bind:value={newName} aria-label="New name of {project.key}" required />
        <Button type="submit" size="sm">Save</Button>
        <Button variant="ghost" size="sm" onclick={() => (newName = null)}>Cancel</Button>
      </form>
    {/if}
  </Table.Cell>
  <Table.Cell class="text-right">
    <ConnectAgentDialog {project} />
    <UploadLimitsDialog {project} />
    <Button
      variant="ghost"
      size="sm"
      disabled={project.archived}
      onclick={() => (newName = project.name)}
    >
      Rename
    </Button>
    <Button
      variant="ghost"
      size="sm"
      onclick={() => projectStore.update(project.key, { archived: !project.archived })}
    >
      {project.archived ? 'Unarchive' : 'Archive'}
    </Button>
  </Table.Cell>
</Table.Row>
