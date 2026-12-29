<script lang="ts">
  import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
  import { attempt } from '#lib/shared/api/errors.ts';
  import ColorSwatches from '#lib/shared/colors/ColorSwatches.svelte';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import { labelStore } from '#lib/shared/labels/labelStore.svelte.ts';

  type Props = {
    projectKey: string;
    /** The label to edit; a new one when left out. */
    label?: Schemas['Label'] | undefined;
    onClose: () => void;
  };

  const { projectKey, label, onClose }: Props = $props();

  // What the dialog opened with: a refresh must not undo what is being typed.
  const initial = (() => ({ name: label?.name ?? '', color: label?.color ?? null }))();
  let name = $state(initial.name);
  // `null` leaves a new label's color to the server.
  let color = $state(initial.color);
  let isSending = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    isSending = true;
    const chosen = { ...(color && { color }) };
    const worked = await attempt(() =>
      label
        ? unwrap(
            api.PATCH('/api/labels/{id}', {
              params: { path: { id: label.id } },
              body: { name, ...chosen },
            }),
          )
        : unwrap(api.POST('/api/labels', { body: { project: projectKey, name, ...chosen } })),
    );
    await labelStore.refresh();
    isSending = false;
    if (worked) onClose();
  }
</script>

<Dialog.Root
  bind:open={
    () => true,
    (open) => {
      if (!open) onClose();
    }
  }
>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>{label ? `Edit “${label.name}”` : `New label in ${projectKey}`}</Dialog.Title>
      <Dialog.Description>
        {label ? 'The change applies to every ticket with this label.' : 'Give it a short name.'}
      </Dialog.Description>
    </Dialog.Header>
    <form onsubmit={submit} class="space-y-3">
      <div class="space-y-1.5">
        <Label for="label-name">Name</Label>
        <Input id="label-name" bind:value={name} required />
      </div>
      <fieldset>
        <legend class="mb-1.5 text-sm font-medium">Color</legend>
        <ColorSwatches chosen={color} onPick={(picked: string | null) => (color = picked)} />
        {#if !label && !color}
          <p class="mt-1 text-xs text-muted-foreground">One is picked if you choose none.</p>
        {/if}
      </fieldset>
      <Button type="submit" disabled={isSending}>{label ? 'Save' : 'Create'}</Button>
    </form>
  </Dialog.Content>
</Dialog.Root>
