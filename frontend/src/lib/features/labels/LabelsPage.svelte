<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
  import { attempt } from '#lib/shared/api/errors.ts';
  import * as AlertDialog from '#lib/shared/components/ui/alert-dialog/index.js';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Table from '#lib/shared/components/ui/table/index.js';
  import LabelChip from '#lib/shared/labels/LabelChip.svelte';
  import { labelStore } from '#lib/shared/labels/labelStore.svelte.ts';
  import LabelDialog from './LabelDialog.svelte';
  import MergeLabelDialog from './MergeLabelDialog.svelte';

  type Props = { projectKey: string; projectName: string };

  const { projectKey, projectName }: Props = $props();

  const labels = $derived(labelStore.inProject(projectKey));

  let isCreating = $state(false);
  let toEdit = $state<Schemas['Label']>();
  let toMerge = $state<Schemas['Label']>();
  let toDelete = $state<Schemas['Label']>();

  async function confirmDelete() {
    const label = toDelete;
    toDelete = undefined;
    if (!label) return;
    await attempt(() =>
      unwrap(api.DELETE('/api/labels/{id}', { params: { path: { id: label.id } } })),
    );
    await labelStore.refresh();
  }
</script>

<div class="mx-auto max-w-4xl space-y-3">
  <p class="text-xs text-muted-foreground">Projects / {projectName}</p>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <h1 class="text-2xl font-bold">Labels</h1>
    <Button onclick={() => (isCreating = true)}>
      <Plus aria-hidden="true" /> New label
    </Button>
  </div>

  {#if labelStore.error}
    <p role="alert" class="text-sm text-destructive">{labelStore.error}</p>
  {/if}

  {#if labels.length}
    <div class="rounded-lg border bg-card">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head class="w-full">Label</Table.Head>
            <Table.Head class="text-right">Tickets</Table.Head>
            <Table.Head><span class="sr-only">Actions</span></Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each labels as label (label.id)}
            <Table.Row>
              <Table.Cell><LabelChip label={label.name} of={projectKey} /></Table.Cell>
              <Table.Cell class="text-right tabular-nums">{label.tickets}</Table.Cell>
              <Table.Cell class="text-right whitespace-nowrap">
                <Button variant="ghost" size="sm" onclick={() => (toEdit = label)}>Edit</Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={labels.length < 2}
                  onclick={() => (toMerge = label)}
                >
                  Merge
                </Button>
                <Button variant="destructive" size="sm" onclick={() => (toDelete = label)}>
                  Delete
                </Button>
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    </div>
  {:else if labelStore.isLoaded}
    <p class="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">
      No labels yet. Create one here, or type a new one on a ticket.
    </p>
  {/if}
</div>

{#if isCreating}
  <LabelDialog {projectKey} onClose={() => (isCreating = false)} />
{/if}
{#if toEdit}
  <LabelDialog {projectKey} label={toEdit} onClose={() => (toEdit = undefined)} />
{/if}
{#if toMerge}
  <MergeLabelDialog label={toMerge} onClose={() => (toMerge = undefined)} />
{/if}

<AlertDialog.Root
  open={toDelete !== undefined}
  onOpenChange={(open) => {
    if (!open) toDelete = undefined;
  }}
>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete “{toDelete?.name}”?</AlertDialog.Title>
      <AlertDialog.Description>
        It is taken off every ticket that has it ({toDelete?.tickets} now), and off trashed ones. This
        can't be undone.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <AlertDialog.Footer>
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action onclick={confirmDelete}>Delete</AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
