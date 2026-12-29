<script lang="ts">
  import Pipette from '@lucide/svelte/icons/pipette';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { CHOICE } from './choice.ts';
  import { COLORS, isPresetColor } from './colors.ts';

  type Props = {
    /** A preset's name, one's own such as `#38bdf8`, or `null` for the default. */
    chosen: string | null;
    /** Given when "no color" can be picked, with how that looks. */
    fallback?: { label: string; background: string };
    onPick: (color: string | null) => unknown;
  };

  const { chosen, fallback, onPick }: Props = $props();

  const names = Object.keys(COLORS) as Schemas['ColorName'][];
  const colors = $derived([
    ...(fallback ? [{ value: null, ...fallback }] : []),
    ...names.map((value) => ({ value, ...COLORS[value] })),
  ]);
  const custom = $derived(chosen && !isPresetColor(chosen) ? chosen : undefined);
  // The default blue, where the browser's picker starts.
  let picked = $derived(custom ?? '#38bdf8');
</script>

<div class="flex flex-wrap gap-0.5">
  {#each colors as color (color.value)}
    <label class={CHOICE} title={color.label}>
      <input
        type="radio"
        name="color"
        class="sr-only"
        aria-label={color.label}
        checked={chosen === color.value}
        onchange={() => onPick(color.value)}
      />
      <span class="size-5 rounded-sm {color.background}" aria-hidden="true"></span>
    </label>
  {/each}

  <label class={CHOICE} title="Custom color" data-chosen={custom ? '' : undefined}>
    <!-- Over the whole swatch, so that the browser's picker opens beside it. -->
    <input
      type="color"
      class="absolute inset-0 size-full cursor-pointer opacity-0"
      aria-label="Custom color"
      bind:value={picked}
      onchange={() => onPick(picked)}
    />
    {#if custom}
      <span class="size-5 rounded-sm" style:background-color={custom} aria-hidden="true"></span>
    {:else}
      <Pipette class="size-4" aria-hidden="true" />
    {/if}
  </label>
</div>
