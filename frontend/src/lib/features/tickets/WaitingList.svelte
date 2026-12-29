<script lang="ts">
  import LabelChip from '#lib/shared/labels/LabelChip.svelte';
  import { resolve } from '$app/paths';
  import { Badge } from '#lib/shared/components/ui/badge/index.js';
  import { formatDateTime } from '#lib/shared/format.ts';
  import Markdown from './Markdown.svelte';
  import PriorityText from './PriorityText.svelte';
  import { provideTicketReferences } from './ticketReferences.svelte.ts';
  import { waitingStore } from './waitingStore.svelte.ts';

  type Props = { projectKey: string; projectName: string };

  const { projectKey, projectName }: Props = $props();

  const tickets = $derived(waitingStore.inProject(projectKey));
  provideTicketReferences(() => tickets.map((ticket) => ticket.question?.body ?? ''));
</script>

<div class="max-w-4xl space-y-3">
  <p class="text-xs text-muted-foreground">Projects / {projectName}</p>
  <h1 class="text-2xl font-bold">Waiting on you</h1>

  {#if waitingStore.error}
    <p role="alert" class="text-sm text-destructive">{waitingStore.error}</p>
  {/if}

  {#if tickets.length}
    <ul class="space-y-3">
      {#each tickets as ticket (ticket.key)}
        <li class="space-y-2 rounded-lg border bg-card p-4">
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span class="text-muted-foreground">{ticket.key}</span>
            {#if ticket.question}
              <Badge class="bg-amber-400/15 text-amber-300">Open question</Badge>
            {/if}
            {#if ticket.status === 'To Review'}
              <Badge class="bg-sky-400/15 text-sky-300">To Review</Badge>
            {:else}
              <span class="text-muted-foreground">{ticket.status}</span>
            {/if}
            <PriorityText priority={ticket.priority} />
            {#each ticket.labels as label (label)}
              <LabelChip {label} of={ticket.key} />
            {/each}
          </div>
          <h2 class="font-semibold">
            <a
              href={resolve('/(app)/(tickets)/tickets/[key]', { key: ticket.key })}
              class="hover:text-primary hover:underline"
            >
              {ticket.title}
            </a>
          </h2>
          {#if ticket.question}
            <div class="space-y-1 rounded-lg border border-amber-400/60 bg-amber-400/5 p-3">
              <p class="text-xs text-muted-foreground">
                <span class="font-semibold text-amber-300">{ticket.question.author.name} asks</span>
                · {formatDateTime(ticket.question.createdAt)}
              </p>
              <Markdown source={ticket.question.body} />
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {:else if waitingStore.isLoaded}
    <p class="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">
      Nothing is waiting on you.
    </p>
  {/if}
</div>
