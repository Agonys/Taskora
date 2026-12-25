<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronUp from '@lucide/svelte/icons/chevron-up';
  import Equal from '@lucide/svelte/icons/equal';
  import OctagonAlert from '@lucide/svelte/icons/octagon-alert';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { PRIORITIES_SHOWN } from './fields.ts';

  type Priority = Exclude<Schemas['TicketPriority'], 'none'>;
  type Props = { priority: Priority };

  const { priority }: Props = $props();

  const ICONS: Record<Priority, typeof Equal> = {
    low: ChevronDown,
    medium: Equal,
    high: ChevronUp,
    urgent: OctagonAlert,
  };

  const Icon = $derived(ICONS[priority]);
</script>

<span
  class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium {PRIORITIES_SHOWN[
    priority
  ].color}"
>
  <Icon class="size-3.5" aria-hidden="true" />
  {PRIORITIES_SHOWN[priority].label}
</span>
