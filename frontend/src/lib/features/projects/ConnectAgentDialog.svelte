<!-- The command that connects an agent to Taskora from the repository it works in. -->
<script lang="ts">
  import Copy from '@lucide/svelte/icons/copy';
  import { toast } from 'svelte-sonner';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { copyText } from '#lib/shared/copyText.ts';

  type Props = { project: Schemas['Project'] };

  const { project }: Props = $props();

  // The address of this page, so that signing in finds the browser already logged in.
  const command = $derived(
    `claude mcp add --transport http taskora-${project.key.toLowerCase()} ${window.location.origin}/mcp`,
  );

  async function copy() {
    try {
      await copyText(command);
      toast.success('Command copied.');
    } catch {
      toast.error('The browser refused to copy. Select the command and copy it by hand.');
    }
  }
</script>

<Dialog.Root>
  <Dialog.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="ghost" size="sm">Connect an agent</Button>
    {/snippet}
  </Dialog.Trigger>
  <Dialog.Content class="sm:max-w-3xl">
    <Dialog.Header>
      <Dialog.Title>Connect an agent to {project.name}</Dialog.Title>
      <Dialog.Description>For Claude Code. No token to copy: you sign in here.</Dialog.Description>
    </Dialog.Header>
    <ol class="list-decimal space-y-4 pl-5 text-sm">
      <li class="space-y-2">
        <p>Run this in the repository the agent works in:</p>
        <code class="block rounded-md bg-muted px-3 py-2 break-all">{command}</code>
        <Button size="sm" onclick={copy}><Copy aria-hidden="true" /> Copy</Button>
      </li>
      <li>
        Start Claude Code there, open <code>/mcp</code>, select the server and choose
        <strong>Authenticate</strong>.
      </li>
      <li>In the page that opens, choose the projects and the role, and approve.</li>
    </ol>
    <p class="text-sm text-muted-foreground">
      Keep the name different in each repository: Claude Code shares one sign-in between servers
      with the same name and address.
    </p>
  </Dialog.Content>
</Dialog.Root>
