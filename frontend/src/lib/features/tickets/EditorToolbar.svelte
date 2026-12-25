<script lang="ts">
  import Bold from '@lucide/svelte/icons/bold';
  import Code from '@lucide/svelte/icons/code';
  import Heading2 from '@lucide/svelte/icons/heading-2';
  import Heading3 from '@lucide/svelte/icons/heading-3';
  import Italic from '@lucide/svelte/icons/italic';
  import Link from '@lucide/svelte/icons/link';
  import List from '@lucide/svelte/icons/list';
  import ListOrdered from '@lucide/svelte/icons/list-ordered';
  import Paperclip from '@lucide/svelte/icons/paperclip';
  import SquareCode from '@lucide/svelte/icons/square-code';
  import TextQuote from '@lucide/svelte/icons/text-quote';
  import { editorViewCtx, type CmdKey, type Editor } from '@milkdown/kit/core';
  import type { Ctx } from '@milkdown/kit/ctx';
  import {
    createCodeBlockCommand,
    toggleEmphasisCommand,
    toggleInlineCodeCommand,
    toggleStrongCommand,
    toggleBlockquoteCommand,
    toggleBulletListCommand,
    toggleOrderedListCommand,
    turnIntoTextCommand,
    wrapInHeadingCommand,
  } from '@milkdown/kit/preset/commonmark';
  import { callCommand } from '@milkdown/kit/utils';
  import { toast } from 'svelte-sonner';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { addLink, removeLink, typedUrl } from './editorLinks.ts';

  type Props = { editor: Editor | undefined; disabled: boolean; onAttach: () => void };

  const { editor, disabled, onAttach }: Props = $props();

  let isAddingLink = $state(false);
  let address = $state('');

  function run(action: (ctx: Ctx) => unknown) {
    editor?.action((ctx) => {
      action(ctx);
      ctx.get(editorViewCtx).focus();
    });
  }

  /** The button of the kind the cursor is in turns the block back into plain text. */
  function toggleHeading(level: number) {
    run((ctx) => {
      const { parent } = ctx.get(editorViewCtx).state.selection.$from;
      const isSame = parent.type.name === 'heading' && parent.attrs['level'] === level;
      if (isSame) callCommand(turnIntoTextCommand.key)(ctx);
      else callCommand(wrapInHeadingCommand.key, level)(ctx);
    });
  }

  function toggleCodeBlock() {
    run((ctx) => {
      const { parent } = ctx.get(editorViewCtx).state.selection.$from;
      const command =
        parent.type.name === 'code_block' ? turnIntoTextCommand : createCodeBlockCommand;
      callCommand(command.key)(ctx);
    });
  }

  function link() {
    run((ctx) => {
      if (!removeLink(ctx)) isAddingLink = true;
    });
  }

  function closeLink() {
    isAddingLink = false;
    address = '';
    run(() => undefined);
  }

  function confirmLink() {
    const url = typedUrl(address);
    if (!url) {
      toast.error('Enter a web address, such as https://example.com.');
      return;
    }
    run(addLink(url));
    closeLink();
  }

  function linkKey(event: KeyboardEvent) {
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    // Enter would send the comment and Escape would close the ticket.
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Enter') confirmLink();
    else closeLink();
  }

  /** What a button that only runs one editor command does when clicked. */
  function command(key: CmdKey<unknown>) {
    return () => {
      run(callCommand(key));
    };
  }

  const tools = [
    { label: 'Bold', icon: Bold, use: command(toggleStrongCommand.key) },
    { label: 'Italic', icon: Italic, use: command(toggleEmphasisCommand.key) },
    {
      label: 'Heading',
      icon: Heading2,
      use: () => {
        toggleHeading(2);
      },
    },
    {
      label: 'Subheading',
      icon: Heading3,
      use: () => {
        toggleHeading(3);
      },
    },
    { label: 'Bullet list', icon: List, use: command(toggleBulletListCommand.key) },
    { label: 'Numbered list', icon: ListOrdered, use: command(toggleOrderedListCommand.key) },
    { label: 'Inline code', icon: Code, use: command(toggleInlineCodeCommand.key) },
    { label: 'Code block', icon: SquareCode, use: toggleCodeBlock },
    { label: 'Quote', icon: TextQuote, use: command(toggleBlockquoteCommand.key) },
    { label: 'Link', icon: Link, use: link },
    {
      label: 'Attach files',
      icon: Paperclip,
      use: () => {
        onAttach();
      },
    },
  ];
</script>

<div role="toolbar" aria-label="Formatting" class="flex flex-wrap gap-0.5 border-b p-1">
  {#each tools as tool (tool.label)}
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={tool.label}
      title={tool.label}
      disabled={!editor || disabled}
      onmousedown={(event: MouseEvent) => {
        // Keeps the cursor and the selection in the text.
        event.preventDefault();
      }}
      onclick={tool.use}
    >
      <tool.icon aria-hidden="true" />
    </Button>
  {/each}
</div>

{#if isAddingLink && !disabled}
  <div class="flex gap-2 border-b p-2">
    <Input
      bind:value={address}
      onkeydown={linkKey}
      aria-label="Link address"
      placeholder="https://…"
      autofocus
    />
    <Button size="sm" onclick={confirmLink}>Add link</Button>
    <Button size="sm" variant="ghost" onclick={closeLink}>Cancel</Button>
  </div>
{/if}
