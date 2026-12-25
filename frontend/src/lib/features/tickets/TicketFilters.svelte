<script lang="ts">
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import * as NativeSelect from '#lib/shared/components/ui/native-select/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { STATUSES } from './fields.ts';

  type Props = {
    text: string;
    status: Schemas['TicketStatus'] | '';
    label: string;
    trash: boolean;
    labels: string[];
  };

  let {
    text = $bindable(),
    status = $bindable(),
    label = $bindable(),
    trash = $bindable(),
    labels,
  }: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-2">
  <Input
    type="search"
    bind:value={text}
    placeholder="Search tickets"
    aria-label="Search tickets"
    class="w-full sm:w-56"
  />
  <NativeSelect.Root bind:value={status} aria-label="Status filter">
    <NativeSelect.Option value="">Any status</NativeSelect.Option>
    {#each STATUSES as option (option)}
      <NativeSelect.Option value={option}>{option}</NativeSelect.Option>
    {/each}
  </NativeSelect.Root>
  <NativeSelect.Root bind:value={label} aria-label="Label filter">
    <NativeSelect.Option value="">Any label</NativeSelect.Option>
    {#each labels as option (option)}
      <NativeSelect.Option value={option}>{option}</NativeSelect.Option>
    {/each}
  </NativeSelect.Root>
  <Button
    variant={trash ? 'default' : 'outline'}
    aria-pressed={trash}
    onclick={() => (trash = !trash)}
  >
    <Trash2 aria-hidden="true" /> Trash
  </Button>
</div>
