<script lang="ts">
  import { COLORS, isPresetColor } from '#lib/shared/colors/colors.ts';
  import { labelStore } from './labelStore.svelte.ts';

  type Props = {
    label: string;
    /** The key of the label's project, or of a ticket in it. */
    of: string;
    outlined?: boolean;
  };

  const { label, of, outlined = false }: Props = $props();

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
  class="inline-block px-2 py-0.5 text-xs {style}"
  style:color={outlined ? undefined : custom}
  style:border-color={outlined ? custom : undefined}
  style:background-color={custom && !outlined
    ? `color-mix(in srgb, ${custom} 15%, transparent)`
    : undefined}
>
  {label}
</span>
