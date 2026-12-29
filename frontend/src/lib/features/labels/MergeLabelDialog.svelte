<script lang="ts">
  import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import * as NativeSelect from '#lib/shared/components/ui/native-select/index.js';
  import { labelStore } from '#lib/shared/labels/labelStore.svelte.ts';

  type Props = { label: Schemas['Label']; onClose: () => void };

  const { label, onClose }: Props = $props();

  const others = $derived(
    labelStore.inProject(label.project).filter((other) => other.id !== label.id),
  );
  // Empty until one is chosen: a merge can't be undone, so there is no default.
  let into = $state('');
  let isSending = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    isSending = true;
    const worked = await attempt(() =>
      unwrap(
        api.POST('/api/labels/{id}/merge', {
          params: { path: { id: label.id } },
          body: { into: Number(into) },
        }),
      ),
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
      <Dialog.Title>Merge “{label.name}”</Dialog.Title>
      <Dialog.Description>
        Its tickets get the label you choose instead, and “{label.name}” is deleted. This can't be
        undone.
      </Dialog.Description>
    </Dialog.Header>
    <form onsubmit={submit} class="space-y-3">
      <div class="space-y-1.5">
        <Label for="merge-into">Merge into</Label>
        <NativeSelect.Root id="merge-into" bind:value={into} class="w-full" required>
          <NativeSelect.Option value="" disabled>Choose a label</NativeSelect.Option>
          {#each others as other (other.id)}
            <NativeSelect.Option value={String(other.id)}>{other.name}</NativeSelect.Option>
          {/each}
        </NativeSelect.Root>
      </div>
      <Button type="submit" disabled={isSending}>Merge</Button>
    </form>
  </Dialog.Content>
</Dialog.Root>
