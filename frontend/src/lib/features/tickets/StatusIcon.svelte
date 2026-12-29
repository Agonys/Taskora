<script lang="ts">
  import CircleArrowUp from '@lucide/svelte/icons/circle-arrow-up';
  import CircleCheck from '@lucide/svelte/icons/circle-check';
  import CircleDashed from '@lucide/svelte/icons/circle-dashed';
  import CircleDot from '@lucide/svelte/icons/circle-dot';
  import CircleDotDashed from '@lucide/svelte/icons/circle-dot-dashed';
  import Circle from '@lucide/svelte/icons/circle';
  import CircleX from '@lucide/svelte/icons/circle-x';
  import type { Schemas } from '#lib/shared/api/client.ts';

  type Props = { status: Schemas['TicketStatus'] };

  const { status }: Props = $props();

  // A record, so that a status added by the backend fails the type check here.
  const ICONS: Record<Schemas['TicketStatus'], { icon: typeof Circle; color: string }> = {
    Backlog: { icon: CircleDashed, color: 'text-zinc-500' },
    Todo: { icon: Circle, color: 'text-zinc-300' },
    'In Progress': { icon: CircleDotDashed, color: 'text-sky-400' },
    'To Review': { icon: CircleDot, color: 'text-amber-400' },
    'Ready to Deploy': { icon: CircleArrowUp, color: 'text-violet-400' },
    Done: { icon: CircleCheck, color: 'text-emerald-400' },
    Canceled: { icon: CircleX, color: 'text-red-400' },
  };

  const Icon = $derived(ICONS[status].icon);
</script>

<Icon class="size-4 shrink-0 {ICONS[status].color}" aria-hidden="true" />
