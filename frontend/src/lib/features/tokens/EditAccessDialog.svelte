<script lang="ts">
  import { untrack } from 'svelte';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import ProjectAccessPicker from '#lib/shared/project-access/ProjectAccessPicker.svelte';
  import { isChosen } from '#lib/shared/project-access/projectAccess.ts';

  type Props = {
    token: Schemas['Token'];
    projects: Schemas['Project'][];
    onSave: (access: Schemas['ProjectAccess']) => Promise<boolean>;
    onClose: () => void;
  };

  const { token, projects, onSave, onClose }: Props = $props();

  // A copy taken when the dialog opens, so that refreshing the list doesn't undo the ticks.
  let access = $state.raw(untrack(() => token.projectAccess));

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (await onSave(access)) onClose();
  }
</script>

<Dialog.Root
  open
  onOpenChange={(open) => {
    if (!open) onClose();
  }}
>
  <Dialog.Content class="max-h-[calc(100dvh_-_2rem)] overflow-y-auto">
    <Dialog.Header>
      <Dialog.Title>Projects of “{token.name}”</Dialog.Title>
      <Dialog.Description>
        Applies from the agent's next request, without connecting it again.
      </Dialog.Description>
    </Dialog.Header>
    <form onsubmit={save} class="space-y-4">
      <ProjectAccessPicker {projects} bind:value={access} />
      <div class="flex justify-end gap-2">
        <Button variant="ghost" onclick={onClose}>Cancel</Button>
        <Button type="submit" disabled={!isChosen(access)}>Save access</Button>
      </div>
    </form>
  </Dialog.Content>
</Dialog.Root>
