<script lang="ts">
  import X from '@lucide/svelte/icons/x';
  import { COLORS, isPresetColor } from '#lib/shared/colors/colors.ts';
  import { labelStore } from './labelStore.svelte.ts';

  type Props = {
    label: string;
    /** The key of the label's project, or of a ticket in it. */
    of: string;
    outlined?: boolean;
    /** Puts an “x” inside the chip, which takes the label off. */
    onRemove?: () => void;
    isRemoveDisabled?: boolean;
  };

  const { label, of, outlined = false, onRemove, isRemoveDisabled = false }: Props = $props();

  // Gray until the labels are loaded.
  const color = $derived(labelStore.colorOf(of.split('-')[0] ?? of, label) ?? 'gray');
  const preset = $derived(isPresetColor(color) ? COLORS[color] : undefined);
  // A color of one's own, which no class can name.
  const custom = $derived(preset ? undefined : color);
  const style = $derived(
    outlined
      ? `max-w-full rounded-md border break-all ${preset?.outline ?? ''}`
      : `rounded-full font-semibold ${preset?.chip ?? ''}`,
  );
</script>

<span
  class="{onRemove
    ? 'inline-flex max-w-full items-center gap-1 pr-1'
    : 'inline-block pr-2'} py-0.5 pl-2 text-xs {style}"
  style:color={outlined ? undefined : custom}
  style:border-color={outlined ? custom : undefined}
  style:background-color={custom && !outlined
    ? `color-mix(in srgb, ${custom} 15%, transparent)`
    : undefined}
>
  {#if onRemove}
    <span class="break-all">{label}</span>
    <button
      type="button"
      class="shrink-0 rounded-full p-0.5 opacity-70 hover:bg-foreground/10 hover:opacity-100 disabled:opacity-40 disabled:hover:bg-transparent"
      disabled={isRemoveDisabled}
      aria-label="Remove label {label}"
      onclick={onRemove}
    >
      <X class="size-3" aria-hidden="true" />
    </button>
  {:else}
    {label}
  {/if}
</span>
