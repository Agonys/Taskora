<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import * as NativeSelect from '#lib/shared/components/ui/native-select/index.js';
  import { Textarea } from '#lib/shared/components/ui/textarea/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { PRIORITIES, PRIORITIES_SHOWN, STATUSES } from './fields.ts';
  import { parseLabels } from './labels.ts';
  import { createTicket } from './ticketApi.ts';

  type Props = { open: boolean; projectKey: string };

  let { open = $bindable(), projectKey }: Props = $props();

  // Kept when the dialog is closed, so a slip doesn't lose what was typed.
  let title = $state('');
  let description = $state('');
  let status = $state<Schemas['TicketStatus']>('Backlog');
  let priority = $state<Schemas['TicketPriority']>('none');
  let labels = $state('');
  let dueDate = $state('');
  let isSending = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    isSending = true;
    await attempt(async () => {
      const ticket = await createTicket({
        project: projectKey,
        title,
        description,
        status,
        priority,
        labels: parseLabels(labels),
        dueDate: dueDate || null,
      });
      title = description = labels = dueDate = '';
      status = 'Backlog';
      priority = 'none';
      open = false;
      await goto(resolve('/(app)/(tickets)/tickets/[key]', { key: ticket.key }));
    });
    isSending = false;
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
    <Dialog.Title>Create ticket in {projectKey}</Dialog.Title>
    <form onsubmit={submit} class="space-y-3">
      <div class="space-y-1.5">
        <Label for="new-title">Title</Label>
        <Input id="new-title" bind:value={title} required />
      </div>
      <div class="space-y-1.5">
        <Label for="new-description">Description (Markdown)</Label>
        <Textarea id="new-description" bind:value={description} rows={5} />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div class="space-y-1.5">
          <Label for="new-status">Status</Label>
          <NativeSelect.Root id="new-status" bind:value={status} class="w-full">
            {#each STATUSES as option (option)}
              <NativeSelect.Option value={option}>{option}</NativeSelect.Option>
            {/each}
          </NativeSelect.Root>
        </div>
        <div class="space-y-1.5">
          <Label for="new-priority">Priority</Label>
          <NativeSelect.Root id="new-priority" bind:value={priority} class="w-full">
            {#each PRIORITIES as option (option)}
              <NativeSelect.Option value={option}>
                {PRIORITIES_SHOWN[option].label}
              </NativeSelect.Option>
            {/each}
          </NativeSelect.Root>
        </div>
        <div class="space-y-1.5">
          <Label for="new-labels">Labels, comma separated</Label>
          <Input id="new-labels" bind:value={labels} />
        </div>
        <div class="space-y-1.5">
          <Label for="new-due">Due date</Label>
          <Input id="new-due" type="date" bind:value={dueDate} />
        </div>
      </div>
      <Button type="submit" disabled={isSending}>Create</Button>
    </form>
  </Dialog.Content>
</Dialog.Root>
