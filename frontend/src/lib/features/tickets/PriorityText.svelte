<script lang="ts">
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { PRIORITIES_SHOWN } from './fields.ts';

  type Props = { priority: Schemas['TicketPriority'] };

  const { priority }: Props = $props();
</script>

{#if priority !== 'none'}
  <span class="text-xs font-semibold {PRIORITIES_SHOWN[priority].color}">
    {PRIORITIES_SHOWN[priority].label}
  </span>
{/if}
