<script lang="ts">
  import { editorViewCtx, type Editor } from '@milkdown/kit/core';
  import { TextSelection } from '@milkdown/kit/prose/state';
  import { getMarkdown, replaceAll } from '@milkdown/kit/utils';
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { toast } from 'svelte-sonner';
  import type { UploadIntoText } from './attachmentUpload.ts';
  import EditorToolbar from './EditorToolbar.svelte';
  import { createMarkdownEditor, insertAttachment } from './markdownEditor.ts';

  type Props = {
    /** Markdown. */
    value: string;
    label: string;
    placeholder: string;
    /** Shows the text without letting it be changed; it can still be selected and copied. */
    disabled: boolean;
    onSubmit: () => void;
    upload: UploadIntoText;
    uploading: number;
    /** Given the text as the editor writes it, which may differ in style from `value`. */
    onReady?: (markdown: string) => void;
  };

  let {
    value = $bindable(),
    label,
    placeholder,
    disabled,
    onSubmit,
    upload,
    uploading = $bindable(),
    onReady,
  }: Props = $props();

  let editor = $state.raw<Editor>();
  let picker = $state<HTMLInputElement>();
  // The text the editor holds, to tell a change from outside, such as clearing it after sending.
  let shown = '';

  const mount: Attachment<HTMLElement> = (root) =>
    // Untracked, so that typing doesn't build the editor anew.
    untrack(() => {
      shown = value;
      const created = createMarkdownEditor(root, {
        value,
        label,
        onChange: (markdown) => {
          shown = markdown;
          value = markdown;
        },
        onSubmit: () => {
          onSubmit();
        },
      });
      void created.then(
        (ready) => {
          editor = ready;
          onReady?.(ready.action(getMarkdown()).trimEnd());
        },
        () => toast.error('The editor could not be started. Reload the page.'),
      );

      return () => {
        editor = undefined;
        void created.then((ready) => ready.destroy());
      };
    });

  $effect(() => {
    if (!editor || value === shown) return;
    shown = value;
    editor.action(replaceAll(value, true));
  });

  // Set as the editor's own prop, so that it updates when `disabled` changes.
  $effect(() => {
    const isEditable = !disabled;
    editor?.action((ctx) => {
      ctx.get(editorViewCtx).setProps({ editable: () => isEditable });
    });
  });

  export function focus() {
    editor?.action((ctx) => {
      ctx.get(editorViewCtx).focus();
    });
  }

  async function add(files: Iterable<File>) {
    for (const file of files) {
      uploading += 1;
      const uploaded = await upload(file);
      if (uploaded) editor?.action(insertAttachment(uploaded.key, uploaded.attachment));
      uploading -= 1;
    }
  }

  function pick() {
    if (!picker?.files) return;
    // A copy, because clearing the field, so the same file can be picked again, empties the list.
    void add([...picker.files]);
    picker.value = '';
  }

  // Files are taken before the editor sees them. Marking the event as handled keeps both the editor
  // and the ticket's own drop-anywhere upload from taking them as well. Text is left to the editor.
  function paste(event: ClipboardEvent) {
    if (!event.clipboardData?.files.length) return;
    event.preventDefault();
    if (!disabled) void add([...event.clipboardData.files]);
  }

  function drop(event: DragEvent) {
    if (!event.dataTransfer?.files.length) return;
    event.preventDefault();
    if (disabled) return;
    moveCursor(event.clientX, event.clientY);
    void add([...event.dataTransfer.files]);
  }

  function moveCursor(left: number, top: number) {
    editor?.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      const position = view.posAtCoords({ left, top });
      if (!position) return;
      const selection = TextSelection.near(view.state.doc.resolve(position.pos));
      view.dispatch(view.state.tr.setSelection(selection));
      view.focus();
    });
  }
</script>

<div
  role="group"
  aria-disabled={disabled}
  class={[
    'rounded-lg border border-input bg-input/30 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50',
    disabled && 'opacity-50',
  ]}
  onpastecapture={paste}
  ondropcapture={drop}
>
  <EditorToolbar {editor} {disabled} onAttach={() => picker?.click()} />
  <input bind:this={picker} type="file" multiple class="hidden" onchange={pick} />
  <div class="relative max-h-96 overflow-y-auto">
    {#if !value}
      <p class="pointer-events-none absolute top-2 left-2.5 text-sm text-muted-foreground">
        {placeholder}
      </p>
    {/if}
    <div {@attach mount}></div>
  </div>
</div>
{#if uploading > 0}
  <p role="status" class="text-xs text-muted-foreground">Uploading…</p>
{/if}
