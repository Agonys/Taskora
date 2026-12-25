<script lang="ts">
  import { toast } from 'svelte-sonner';
  import { attempt, errorMessage } from '#lib/shared/api/errors.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { toLink } from './relationKinds.ts';
  import { createTicket, linkTickets, type LoadedTicket } from './ticketApi.ts';

  type Props = { ticket: LoadedTicket; isLocked: boolean; onChanged: () => Promise<void> };

  const { ticket, isLocked, onChanged }: Props = $props();

  let title = $state('');
  let isSending = $state(false);

  // Dropped subtasks, trashed or canceled, are not work that is still to be done.
  const subtasks = $derived(
    ticket.relations.filter(
      ({ kind, trashed, status }) => kind === 'child' && !trashed && status !== 'Canceled',
    ),
  );
  const done = $derived(subtasks.filter(({ status }) => status === 'Done').length);

  async function add(event: SubmitEvent) {
    event.preventDefault();
    if (isLocked) return;
    isSending = true;
    await attempt(async () => {
      const [project = ''] = ticket.key.split('-');
      const subtask = await createTicket({ project, title });
      // Cleared here, so that a failed link doesn't invite creating the ticket twice.
      title = '';
      try {
        await linkTickets(toLink('child', ticket.key, subtask.key));
      } catch (error) {
        toast.error(`${subtask.key} was created but not linked: ${errorMessage(error)}`);
      }
    });
    await onChanged();
    isSending = false;
  }
</script>

{#if subtasks.length}
  <div class="flex items-center gap-2 text-xs text-muted-foreground">
    <span>{done} of {subtasks.length} subtasks done</span>
    <progress
      class="h-1.5 flex-1 appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
      aria-label="Subtasks done"
      max={subtasks.length}
      value={done}
    ></progress>
  </div>
{/if}

{#if !ticket.deletedAt}
  <form onsubmit={add} class="flex gap-2">
    <Input
      bind:value={title}
      aria-label="Title of the new subtask"
      placeholder="New subtask title"
      class="h-7 min-w-0 flex-1"
      disabled={isLocked}
      required
    />
    <Button type="submit" size="sm" variant="outline" disabled={isSending || isLocked}>
      Add subtask
    </Button>
  </form>
{/if}
