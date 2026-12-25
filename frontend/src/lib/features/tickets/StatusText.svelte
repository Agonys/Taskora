<script lang="ts">
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { STATUS_DOTS } from './fields.ts';

  type Props = { status: Schemas['TicketStatus'] };

  const { status }: Props = $props();
</script>

<span class="inline-flex items-center gap-1.5 whitespace-nowrap">
  <span class="size-2 rounded-full {STATUS_DOTS[status]}" aria-hidden="true"></span>
  {status}
</span>
