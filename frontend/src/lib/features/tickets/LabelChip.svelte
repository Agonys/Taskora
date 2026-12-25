<script lang="ts">
  type Props = { label: string; outlined?: boolean };

  const { label, outlined = false }: Props = $props();

  const COLORS = [
    { filled: 'bg-violet-400/15 text-violet-300', outlined: 'border-violet-400/60' },
    { filled: 'bg-sky-400/15 text-sky-300', outlined: 'border-sky-400/60' },
    { filled: 'bg-emerald-400/15 text-emerald-300', outlined: 'border-emerald-400/60' },
    { filled: 'bg-red-400/15 text-red-300', outlined: 'border-red-400/60' },
    { filled: 'bg-amber-400/15 text-amber-300', outlined: 'border-amber-400/60' },
  ];

  // The same label gets the same colour everywhere.
  const color = $derived(
    COLORS[
      Array.from(label, (letter) => letter.charCodeAt(0)).reduce((a, b) => a + b, 0) % COLORS.length
    ],
  );
  const style = $derived(
    outlined
      ? `max-w-full rounded-md border break-all ${color?.outlined}`
      : `rounded-full font-semibold ${color?.filled}`,
  );
</script>

<span class="inline-block px-2 py-0.5 text-xs {style}">{label}</span>
