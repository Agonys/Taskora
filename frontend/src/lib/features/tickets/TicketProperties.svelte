<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { resolve } from '$app/paths';
  import { toast } from 'svelte-sonner';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import * as NativeSelect from '#lib/shared/components/ui/native-select/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { formatDateTime } from '#lib/shared/format.ts';
  import { PRIORITIES, PRIORITIES_SHOWN, STATUSES } from './fields.ts';
  import InlineInput from './InlineInput.svelte';
  import { safeUrl } from './safeUrl.ts';
  import { restoreTicket, trashTicket, updateTicket, type LoadedTicket } from './ticketApi.ts';
  import TicketLabels from './TicketLabels.svelte';

  type Props = { ticket: LoadedTicket; isLocked: boolean; onChanged: () => Promise<void> };

  const { ticket, isLocked, onChanged }: Props = $props();

  const isTrashed = $derived(ticket.deletedAt !== null);
  const isDisabled = $derived(isTrashed || isLocked);
  const link = $derived(ticket.threadLink ? safeUrl(ticket.threadLink) : null);

  async function change(action: () => Promise<unknown>): Promise<boolean> {
    const worked = await attempt(action);
    await onChanged();

    return worked;
  }

  const save = (changes: Schemas['UpdateTicket']) =>
    change(() => updateTicket(ticket.key, changes));

  const saveLabelsOf = (key: string) => (labels: string[]) =>
    change(() => updateTicket(key, { labels }));

  type SelectEvent = Event & { currentTarget: HTMLSelectElement };

  // A refused choice must not stay in the field as if it had been saved.
  async function saveChoice(field: 'status' | 'priority', select: HTMLSelectElement) {
    const worked = await save({ [field]: select.value });
    if (!worked) select.value = ticket[field];
  }

  const saveStatus = ({ currentTarget }: SelectEvent) => saveChoice('status', currentTarget);
  const savePriority = ({ currentTarget }: SelectEvent) => saveChoice('priority', currentTarget);

  async function trash() {
    if (await change(() => trashTicket(ticket.key))) {
      toast.success(`${ticket.key} moved to the trash.`);
    }
  }

  const dates = $derived(
    [
      { name: 'Created', value: ticket.createdAt },
      { name: 'Updated', value: ticket.updatedAt },
      { name: 'Started', value: ticket.startedAt },
      { name: 'Completed', value: ticket.completedAt },
    ].flatMap(({ name, value }) => (value ? [{ name, value }] : [])),
  );
</script>

<aside
  class="shrink-0 space-y-4 border-t bg-background p-4 md:w-72 md:overflow-y-auto md:border-t-0 md:border-l md:pt-12"
>
  {#if isLocked}
    <p class="rounded-lg border border-amber-400/60 bg-amber-400/5 p-3">
      The project is archived, so this ticket can't be changed.
      <a href={resolve('/(app)/projects')} class="text-primary underline hover:text-primary/80">
        Unarchive it
      </a> first.
    </p>
  {/if}

  {#if isTrashed}
    <div class="space-y-2 rounded-lg border border-destructive/60 p-3">
      <p>This ticket is in the trash.</p>
      <Button size="sm" disabled={isLocked} onclick={() => change(() => restoreTicket(ticket.key))}>
        Restore
      </Button>
    </div>
  {/if}

  <div class="space-y-1.5">
    <Label for="ticket-status">Status</Label>
    <NativeSelect.Root
      id="ticket-status"
      class="w-full"
      disabled={isDisabled}
      value={ticket.status}
      onchange={saveStatus}
    >
      {#each STATUSES as option (option)}
        <NativeSelect.Option value={option}>{option}</NativeSelect.Option>
      {/each}
    </NativeSelect.Root>
  </div>

  <div class="space-y-1.5">
    <Label for="ticket-priority">Priority</Label>
    <NativeSelect.Root
      id="ticket-priority"
      class="w-full {PRIORITIES_SHOWN[ticket.priority].color}"
      disabled={isDisabled}
      value={ticket.priority}
      onchange={savePriority}
    >
      {#each PRIORITIES as option (option)}
        <NativeSelect.Option value={option}>{PRIORITIES_SHOWN[option].label}</NativeSelect.Option>
      {/each}
    </NativeSelect.Root>
  </div>

  <!-- A save can wait for the one before, so it is tied to its ticket, not to the one shown. -->
  {#key ticket.key}
    <TicketLabels
      ticketKey={ticket.key}
      labels={ticket.labels}
      {isTrashed}
      {isLocked}
      onSave={saveLabelsOf(ticket.key)}
    />
  {/key}

  <div class="space-y-1.5">
    <Label for="ticket-due">Due date</Label>
    <InlineInput
      id="ticket-due"
      type="date"
      disabled={isDisabled}
      value={ticket.dueDate ?? ''}
      onSave={(value: string) => save({ dueDate: value || null })}
    />
  </div>

  <div class="space-y-1.5">
    <Label for="ticket-release">Release</Label>
    <InlineInput
      id="ticket-release"
      disabled={isDisabled}
      value={ticket.release ?? ''}
      onSave={(value: string) => save({ release: value || null })}
    />
  </div>

  <div class="space-y-1.5">
    <Label for="ticket-branch">Branch</Label>
    <InlineInput
      id="ticket-branch"
      disabled={isDisabled}
      value={ticket.branch ?? ''}
      onSave={(value: string) => save({ branch: value || null })}
    />
  </div>

  <div class="space-y-1.5">
    <Label for="ticket-thread">Thread link</Label>
    <InlineInput
      id="ticket-thread"
      disabled={isDisabled}
      value={ticket.threadLink ?? ''}
      onSave={(value: string) => save({ threadLink: value || null })}
    />
    {#if link}
      <!-- eslint-disable svelte/no-navigation-without-resolve -- leads to another site -->
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-1 text-primary hover:underline"
      >
        <ExternalLink class="size-3.5" aria-hidden="true" /> Open thread
      </a>
      <!-- eslint-enable svelte/no-navigation-without-resolve -->
    {:else if ticket.threadLink}
      <p class="text-xs text-muted-foreground">Only http and https links can be opened.</p>
    {/if}
  </div>

  <dl class="space-y-1 border-t pt-3 text-xs text-muted-foreground">
    {#each dates as date (date.name)}
      <div class="flex justify-between gap-2">
        <dt>{date.name}</dt>
        <dd>{formatDateTime(date.value)}</dd>
      </div>
    {/each}
  </dl>

  {#if !isTrashed}
    <Button variant="destructive" size="sm" disabled={isLocked} onclick={trash}>
      <Trash2 aria-hidden="true" /> Delete
    </Button>
  {/if}
</aside>
