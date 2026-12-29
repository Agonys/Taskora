<script lang="ts">
  import type { Schemas } from '#lib/shared/api/client.ts';
  import ColorSwatches from '#lib/shared/colors/ColorSwatches.svelte';
  import { DEFAULT_COLOR } from './look.ts';
  import { projectStore } from './projectStore.svelte.ts';

  type Props = { project: Schemas['Project'] };

  const { project }: Props = $props();

  // What is shown as picked. It follows the project, and goes back to it when a save fails.
  let chosen = $derived(project.color);

  async function save(color: string | null) {
    chosen = color;
    if (!(await projectStore.update(project.key, { color }))) chosen = project.color;
  }
</script>

<fieldset disabled={project.archived}>
  <legend class="mb-1.5 text-sm font-medium">Color</legend>
  <ColorSwatches {chosen} fallback={DEFAULT_COLOR} onPick={save} />
</fieldset>
