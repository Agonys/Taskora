<script lang="ts">
  import { attempt } from '#lib/shared/api/errors.ts';
  import * as AlertDialog from '#lib/shared/components/ui/alert-dialog/index.js';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { uploadFile } from './attachmentUpload.ts';
  import type { CommentDraft } from './commentDraft.ts';
  import Markdown from './Markdown.svelte';
  import MarkdownEditor from './MarkdownEditor.svelte';
  import { addComment, deleteComment, type LoadedTicket } from './ticketApi.ts';
  import TicketComment from './TicketComment.svelte';

  type Props = {
    ticket: LoadedTicket;
    isLocked: boolean;
    onChanged: () => Promise<void>;
    compress: boolean;
    body: string;
    draft: CommentDraft | undefined;
  };

  let {
    ticket,
    isLocked,
    onChanged,
    compress,
    body = $bindable(),
    draft = $bindable(),
  }: Props = $props();

  let toDelete = $state<LoadedTicket['comments'][number]>();
  // One at a time, so that starting another edit can't throw typed text away.
  const isEditing = $derived(ticket.comments.some(({ id }) => id === draft?.id));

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

  async function confirmDelete() {
    const comment = toDelete;
    toDelete = undefined;
    if (!comment) return;
    await attempt(() => deleteComment(ticket.key, comment.id));
    await onChanged();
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
      <TicketComment
        ticketKey={ticket.key}
        {comment}
        {isLocked}
        isTrashed={Boolean(ticket.deletedAt)}
        {isEditing}
        {onChanged}
        onDelete={() => (toDelete = comment)}
        {upload}
        bind:draft
      />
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

<AlertDialog.Root
  open={toDelete !== undefined}
  onOpenChange={(open) => {
    if (!open) toDelete = undefined;
  }}
>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete the comment by {toDelete?.author.name}?</AlertDialog.Title>
      <AlertDialog.Description>
        It is no longer shown anywhere, and can't be brought back here.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <AlertDialog.Footer>
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action disabled={isLocked} onclick={confirmDelete}>
        Delete comment
      </AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
