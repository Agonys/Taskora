<script lang="ts">
  type Props = { label: string };

  const { label }: Props = $props();

  const COLORS = [
    'bg-violet-400/15 text-violet-300',
    'bg-sky-400/15 text-sky-300',
    'bg-emerald-400/15 text-emerald-300',
    'bg-red-400/15 text-red-300',
    'bg-amber-400/15 text-amber-300',
  ];

  // The same label gets the same colour everywhere.
  const color = $derived(
    COLORS[
      Array.from(label, (letter) => letter.charCodeAt(0)).reduce((a, b) => a + b, 0) % COLORS.length
    ],
  );
</script>

<span class="inline-block rounded-full px-2 py-0.5 text-xs font-semibold {color}">{label}</span>
