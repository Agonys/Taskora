<script lang="ts">
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import UploadLimitsForm from './UploadLimitsForm.svelte';

  type Props = { project: Schemas['Project'] };

  const { project }: Props = $props();

  let open = $state(false);
</script>

<Dialog.Root bind:open>
  <Dialog.Trigger disabled={project.archived}>
    {#snippet child({ props })}
      <Button {...props} variant="ghost" size="sm">Upload limits</Button>
    {/snippet}
  </Dialog.Trigger>
  <Dialog.Content class="max-h-[calc(100dvh_-_2rem)] overflow-y-auto">
    <Dialog.Header>
      <Dialog.Title>Upload limits of {project.name}</Dialog.Title>
      <Dialog.Description>
        A safety net against accidents, such as an upload loop. They apply to your uploads and to
        agents'. Files already stored stay, even over a limit.
      </Dialog.Description>
    </Dialog.Header>

    <UploadLimitsForm projectKey={project.key} onSaved={() => (open = false)} />
  </Dialog.Content>
</Dialog.Root>
