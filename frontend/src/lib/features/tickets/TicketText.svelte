<script lang="ts">
  import Pencil from '@lucide/svelte/icons/pencil';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Textarea } from '#lib/shared/components/ui/textarea/index.js';
  import Markdown from './Markdown.svelte';
  import { updateTicket, type LoadedTicket } from './ticketApi.ts';

  type Props = {
    ticket: LoadedTicket;
    isLocked: boolean;
    onChanged: () => Promise<void>;
    isDirty: boolean;
  };

  let { ticket, isLocked, onChanged, isDirty = $bindable() }: Props = $props();

  interface Draft {
    title: string;
    description: string;
    /** The text and version the edit started from. */
    before: { title: string; description: string };
    version: number;
  }

  // Only the draft is edited, so refreshing the ticket never touches what is being typed.
  let draft = $state<Draft>();
  let isSaving = $state(false);

  // Not while saving, when the new version is the user's own.
  const isStale = $derived(!isSaving && draft !== undefined && draft.version !== ticket.version);

  $effect(() => {
    isDirty =
      draft !== undefined &&
      (draft.title !== draft.before.title || draft.description !== draft.before.description);
  });

  function edit() {
    const { title, description, version } = ticket;
    draft = { title, description, before: { title, description }, version };
  }

  /** `version` is the one being replaced: the current one only when the user chose to. */
  async function save(version: number) {
    if (!draft) return;
    const { title, description, before } = draft;
    isSaving = true;
    const worked = await attempt(() =>
      updateTicket(ticket.key, {
        // Only what the user changed, so the other field keeps someone else's edit.
        ...(title !== before.title && { title }),
        ...(description !== before.description && { description }),
        version,
      }),
    );
    // Also after a refusal: it shows the newer text the draft collided with.
    await onChanged();
    if (worked) draft = undefined;
    isSaving = false;
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (draft && !isStale && !isLocked) void save(draft.version);
  }
</script>

<section class="space-y-3">
  <p class="text-xs text-muted-foreground">{ticket.key}</p>

  {#if draft}
    <Dialog.Title class="sr-only">{ticket.title}</Dialog.Title>
    <form onsubmit={submit} class="space-y-3">
      <!-- Read-only, not disabled, so that text typed before the lock can still be copied. -->
      <Input
        bind:value={draft.title}
        aria-label="Title"
        class="text-base font-semibold read-only:opacity-50"
        readonly={isLocked}
        required
      />
      <Textarea
        bind:value={draft.description}
        aria-label="Description"
        class="read-only:opacity-50"
        readonly={isLocked}
        rows={12}
      />

      {#if isStale}
        <div role="alert" class="space-y-2 rounded-lg border border-amber-400/60 p-3">
          <p class="font-semibold text-amber-300">
            The title or description was changed while you were editing.
          </p>
          <p>Your text above is kept. Compare it with the current one before you save.</p>
          <details>
            <summary class="text-primary hover:underline">Show the current text</summary>
            <p class="mt-2 font-semibold">{ticket.title}</p>
            <pre
              class="mt-1 max-h-60 overflow-auto rounded-md bg-muted p-2 whitespace-pre-wrap">{ticket.description}</pre>
          </details>
          <div class="flex flex-wrap gap-2">
            <Button size="sm" onclick={() => save(ticket.version)} disabled={isSaving || isLocked}>
              Save mine over it
            </Button>
            <Button size="sm" variant="outline" onclick={() => (draft = undefined)}>
              Discard mine
            </Button>
          </div>
        </div>
      {/if}

      <div class="flex gap-2">
        <Button type="submit" disabled={isStale || isSaving || isLocked}>Save</Button>
        <Button variant="outline" onclick={() => (draft = undefined)}>Cancel</Button>
      </div>
    </form>
  {:else}
    <Dialog.Title class="pr-8 text-xl leading-snug font-bold break-words">
      {ticket.title}
    </Dialog.Title>
    {#if ticket.description}
      <Markdown source={ticket.description} />
    {:else}
      <p class="text-muted-foreground">No description.</p>
    {/if}
    {#if !ticket.deletedAt}
      <!-- In the popup's top right corner, left of its close button. -->
      <Button
        size="sm"
        variant="outline"
        class="absolute top-2 right-11 z-10"
        disabled={isLocked}
        onclick={edit}
      >
        <Pencil aria-hidden="true" /> Edit
      </Button>
    {/if}
  {/if}
</section>
