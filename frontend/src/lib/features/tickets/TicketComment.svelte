<script lang="ts">
  import Pencil from '@lucide/svelte/icons/pencil';
  import Trash from '@lucide/svelte/icons/trash-2';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { Badge } from '#lib/shared/components/ui/badge/index.js';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { formatDateTime } from '#lib/shared/format.ts';
  import type { UploadIntoText } from './attachmentUpload.ts';
  import { isChanged, type CommentDraft } from './commentDraft.ts';
  import Markdown from './Markdown.svelte';
  import MarkdownEditor from './MarkdownEditor.svelte';
  import { editComment, type LoadedTicket } from './ticketApi.ts';

  type Props = {
    ticketKey: string;
    comment: LoadedTicket['comments'][number];
    isLocked: boolean;
    isTrashed: boolean;
    /** Whether this or another comment is being edited. */
    isEditing: boolean;
    onChanged: () => Promise<void>;
    onDelete: () => void;
    upload: UploadIntoText;
    draft: CommentDraft | undefined;
  };

  let {
    ticketKey,
    comment,
    isLocked,
    isTrashed,
    isEditing,
    onChanged,
    onDelete,
    upload,
    draft = $bindable(),
  }: Props = $props();

  let isSaving = $state(false);
  let uploading = $state(0);
  const own = $derived(draft?.id === comment.id ? draft : undefined);

  function edit() {
    draft = { id: comment.id, body: comment.body, before: comment.body };
  }

  // The editor may be ready only after the edit was cancelled. A baseline is kept if the editor is
  // built again, when the draft may hold typed text.
  function keepBaseline(markdown: string) {
    if (own) own.baseline ??= markdown;
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    void save();
  }

  async function save() {
    // Not while a file is on its way into the text.
    if (!own || !own.body.trim() || isSaving || uploading > 0 || isLocked) return;
    // Nothing typed, nothing sent: the stored text stays exactly as it is.
    if (!isChanged(own)) {
      draft = undefined;
      return;
    }
    isSaving = true;
    const { id, body } = own;
    const worked = await attempt(() => editComment(ticketKey, id, body));
    await onChanged();
    if (worked) draft = undefined;
    isSaving = false;
  }
</script>

<li class="space-y-1 rounded-lg border bg-background p-3">
  <div class="flex items-start gap-2">
    <p class="flex flex-1 flex-wrap items-center gap-2 text-xs text-muted-foreground">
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
    {#if !isTrashed && !own}
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Edit the comment by {comment.author.name}"
        disabled={isLocked || isEditing}
        onclick={edit}
      >
        <Pencil aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Delete the comment by {comment.author.name}"
        disabled={isLocked}
        onclick={onDelete}
      >
        <Trash aria-hidden="true" />
      </Button>
    {/if}
  </div>

  {#if own}
    <form onsubmit={submit} class="space-y-2">
      <MarkdownEditor
        bind:value={own.body}
        bind:uploading
        onReady={keepBaseline}
        onSubmit={() => void save()}
        {upload}
        label="Comment text"
        placeholder="The comment can't be empty."
        disabled={isLocked}
      />
      {#if !isSaving && comment.body !== own.before}
        <div role="alert" class="space-y-1 text-amber-300">
          <p>This comment was changed while you were editing. Saving replaces the new text:</p>
          <pre
            class="max-h-40 overflow-auto rounded-md bg-muted p-2 whitespace-pre-wrap text-foreground">{comment.body}</pre>
        </div>
      {/if}
      <div class="flex gap-2">
        <Button
          type="submit"
          size="sm"
          disabled={isSaving || uploading > 0 || isLocked || !own.body.trim()}
        >
          Save
        </Button>
        <Button size="sm" variant="outline" onclick={() => (draft = undefined)}>Cancel</Button>
      </div>
    </form>
  {:else}
    <Markdown source={comment.body} />
  {/if}
</li>
