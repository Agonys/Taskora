<script lang="ts">
  import X from '@lucide/svelte/icons/x';
  import { resolve } from '$app/paths';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import * as NativeSelect from '#lib/shared/components/ui/native-select/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { RELATION_KINDS, RELATION_NAMES, toLink } from './relationKinds.ts';
  import StatusText from './StatusText.svelte';
  import TicketSubtasks from './TicketSubtasks.svelte';
  import { linkTickets, unlinkTickets, type LoadedTicket } from './ticketApi.ts';

  type Props = {
    ticket: LoadedTicket;
    /** Whether a ticket's project is archived. A link changes both of its tickets. */
    isArchived: (key: string) => boolean;
    onChanged: () => Promise<void>;
  };

  const { ticket, isArchived, onChanged }: Props = $props();

  const isLocked = $derived(isArchived(ticket.key));

  let kind = $state<Schemas['Relation']['kind']>('related');
  let other = $state('');
  const isOtherArchived = $derived(isArchived(other));

  async function add(event: SubmitEvent) {
    event.preventDefault();
    if (isLocked || isOtherArchived) return;
    const key = other.trim().toUpperCase();
    if (await attempt(() => linkTickets(toLink(kind, ticket.key, key)))) other = '';
    await onChanged();
  }

  async function remove(relation: Schemas['Relation']) {
    await attempt(() => unlinkTickets(toLink(relation.kind, ticket.key, relation.key)));
    await onChanged();
  }
</script>

<section class="space-y-2">
  <h3 class="font-semibold">Relations</h3>

  <ul class="space-y-1">
    {#each ticket.relations as relation (`${relation.kind} ${relation.key}`)}
      <li class="flex items-center gap-2 rounded-md border bg-background px-2 py-1">
        <span class="w-20 shrink-0 text-xs text-muted-foreground">
          {RELATION_NAMES[relation.kind]}
        </span>
        <a
          href={resolve('/(app)/(tickets)/tickets/[key]', { key: relation.key })}
          class="min-w-0 flex-1 truncate hover:underline"
        >
          <span class="text-muted-foreground">{relation.key}</span>
          <span class={relation.trashed ? 'line-through' : ''}>{relation.title}</span>
        </a>
        {#if !isLocked && isArchived(relation.key)}
          <span class="text-xs text-muted-foreground">Project archived</span>
        {/if}
        <span class="text-xs"><StatusText status={relation.status} /></span>
        {#if !ticket.deletedAt}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Remove link to {relation.key}"
            disabled={isLocked || isArchived(relation.key)}
            onclick={() => remove(relation)}
          >
            <X aria-hidden="true" />
          </Button>
        {/if}
      </li>
    {/each}
  </ul>

  <TicketSubtasks {ticket} {isLocked} {onChanged} />

  {#if !ticket.deletedAt}
    <form onsubmit={add} class="flex flex-wrap gap-2">
      <NativeSelect.Root
        size="sm"
        bind:value={kind}
        aria-label="Kind of relation"
        disabled={isLocked}
      >
        {#each RELATION_KINDS as option (option)}
          <NativeSelect.Option value={option}>{RELATION_NAMES[option]}</NativeSelect.Option>
        {/each}
      </NativeSelect.Root>
      <Input
        bind:value={other}
        aria-label="Key of the other ticket"
        placeholder="Ticket key"
        class="h-7 w-32"
        disabled={isLocked}
        required
      />
      <Button type="submit" size="sm" variant="outline" disabled={isLocked || isOtherArchived}>
        Add link
      </Button>
      {#if !isLocked && isOtherArchived}
        <p role="status" class="w-full text-xs text-muted-foreground">
          That ticket's project is archived, so it can't be linked.
        </p>
      {/if}
    </form>
  {/if}
</section>
