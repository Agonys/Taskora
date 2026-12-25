<script lang="ts">
  import { attempt } from '#lib/shared/api/errors.ts';
  import { Badge } from '#lib/shared/components/ui/badge/index.js';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { formatDateTime } from '#lib/shared/format.ts';
  import { uploadFile } from './attachmentUpload.ts';
  import Markdown from './Markdown.svelte';
  import MarkdownEditor from './MarkdownEditor.svelte';
  import { addComment, type LoadedTicket } from './ticketApi.ts';

  type Props = {
    ticket: LoadedTicket;
    isLocked: boolean;
    onChanged: () => Promise<void>;
    compress: boolean;
    body: string;
  };

  let { ticket, isLocked, onChanged, compress, body = $bindable() }: Props = $props();

  const placeholder = $derived.by(() => {
    if (isLocked) return 'The project is archived, so no comments can be added.';
    return ticket.question ? 'Write your reply…' : 'Add a comment…';
  });

  let isSending = $state(false);
  let uploading = $state(0);
  // Only what is used: the linter can't read the type of another component.
  let editor = $state<{ focus: () => void }>();

  async function send() {
    const sent = body;
    // Not while a file is on its way into the text.
    if (!sent.trim() || isSending || uploading > 0 || isLocked) return;
    isSending = true;
    const worked = await attempt(() => addComment(ticket.key, sent));
    await onChanged();
    if (worked && body === sent) body = '';
    isSending = false;
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    void send();
  }

  async function upload(file: File) {
    const key = ticket.key;
    const attachment = await uploadFile(key, file, compress);
    if (!attachment) return undefined;
    await onChanged();
    // Not into the comment of another ticket, opened while the file was on its way.
    return ticket.key === key ? { key, attachment } : undefined;
  }
</script>

<div class="space-y-3">
  {#if ticket.question}
    <div class="space-y-2 rounded-lg border border-amber-400/60 bg-amber-400/5 p-3">
      <p class="font-semibold text-amber-300">{ticket.question.author.name} needs your answer</p>
      <Markdown source={ticket.question.body} />
      {#if !ticket.deletedAt}
        <Button size="sm" disabled={isLocked} onclick={() => editor?.focus()}>Reply</Button>
      {/if}
    </div>
  {/if}

  <ul class="space-y-3">
    {#each ticket.comments as comment (comment.id)}
      <li class="space-y-1 rounded-lg border bg-background p-3">
        <p class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span class="font-semibold text-foreground">{comment.author.name}</span>
          <span>{comment.author.role}</span>
          <span>{formatDateTime(comment.createdAt)}</span>
          {#if comment.needsUser}
            <Badge class="bg-amber-400/15 text-amber-300">Needs user</Badge>
          {/if}
          {#if comment.resolves}
            <Badge class="bg-emerald-400/15 text-emerald-300">Resolves</Badge>
          {/if}
        </p>
        <Markdown source={comment.body} />
      </li>
    {/each}
  </ul>

  {#if !ticket.deletedAt}
    <form onsubmit={submit} class="space-y-2">
      <MarkdownEditor
        bind:this={editor}
        bind:value={body}
        bind:uploading
        onSubmit={() => void send()}
        {upload}
        label="Comment"
        {placeholder}
        disabled={isLocked}
      />
      <Button
        type="submit"
        size="sm"
        disabled={isSending || uploading > 0 || !body.trim() || isLocked}
      >
        {ticket.question ? 'Send reply' : 'Comment'}
      </Button>
    </form>
  {/if}
</div>
