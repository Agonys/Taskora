<script lang="ts">
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import ColorChoices from './ColorChoices.svelte';
  import IconChoices from './IconChoices.svelte';
  import ProjectMark from './ProjectMark.svelte';

  type Props = { project: Schemas['Project'] };

  const { project }: Props = $props();
</script>

<Dialog.Root>
  <Dialog.Trigger
    class="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-secondary disabled:pointer-events-none disabled:opacity-50"
    aria-label="Color and icon of {project.key}"
    title="Color and icon"
    disabled={project.archived}
  >
    <ProjectMark {project} />
  </Dialog.Trigger>
  <Dialog.Content class="max-h-[calc(100dvh_-_2rem)] overflow-y-auto">
    <Dialog.Header>
      <Dialog.Title>Color and icon of {project.name}</Dialog.Title>
      <Dialog.Description>Shown beside the project's name. Saved as you choose.</Dialog.Description>
    </Dialog.Header>

    <ColorChoices {project} />
    <IconChoices {project} />
  </Dialog.Content>
</Dialog.Root>
