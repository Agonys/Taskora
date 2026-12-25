<script lang="ts">
  import Pipette from '@lucide/svelte/icons/pipette';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { CHOICE } from './choice.ts';
  import { COLORS, DEFAULT_COLOR, isPresetColor } from './look.ts';
  import { projectStore } from './projectStore.svelte.ts';

  type Props = { project: Schemas['Project'] };

  const { project }: Props = $props();

  // `null` is the default, which the API takes as such.
  const colors = [null, ...(Object.keys(COLORS) as Schemas['ProjectColor'][])];

  // What is shown as picked. It follows the project, and goes back to it when a save fails.
  let chosen = $derived(project.color);
  const custom = $derived(chosen && !isPresetColor(chosen) ? chosen : undefined);
  // The default blue, where the browser's picker starts.
  let picked = $derived(custom ?? '#38bdf8');

  async function save(color: string | null) {
    chosen = color;
    if (await projectStore.update(project.key, { color })) return;

    chosen = project.color;
    picked = custom ?? '#38bdf8';
  }
</script>

<fieldset disabled={project.archived}>
  <legend class="mb-1.5 text-sm font-medium">Color</legend>
  <div class="flex flex-wrap gap-0.5">
    {#each colors as color (color)}
      {const shown = $derived(color ? COLORS[color] : DEFAULT_COLOR)}
      <label class={CHOICE} title={shown.label}>
        <input
          type="radio"
          name="color"
          class="sr-only"
          aria-label={shown.label}
          checked={chosen === color}
          onchange={() => save(color)}
        />
        <span class="size-5 rounded-sm {shown.background}" aria-hidden="true"></span>
      </label>
    {/each}

    <label class={CHOICE} title="Custom color" data-chosen={custom ? '' : undefined}>
      <!-- Over the whole swatch, so that the browser's picker opens beside it. -->
      <input
        type="color"
        class="absolute inset-0 size-full cursor-pointer opacity-0"
        aria-label="Custom color"
        bind:value={picked}
        onchange={() => save(picked)}
      />
      {#if custom}
        <span class="size-5 rounded-sm" style:background-color={custom} aria-hidden="true"></span>
      {:else}
        <Pipette class="size-4" aria-hidden="true" />
      {/if}
    </label>
  </div>
</fieldset>
