<script lang="ts">
  import { toast } from 'svelte-sonner';
  import { errorMessage } from '#lib/shared/api/errors.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import { changePassword } from './session.ts';

  type Props = { open: boolean };

  let { open = $bindable() }: Props = $props();

  let currentPassword = $state('');
  let newPassword = $state('');
  let repeated = $state('');
  let failure = $state('');

  // Passwords don't stay in the page once the dialog is closed.
  $effect(() => {
    if (open) return;
    currentPassword = newPassword = repeated = failure = '';
  });

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (newPassword !== repeated) {
      failure = 'The new passwords differ.';
      return;
    }

    try {
      await changePassword({ currentPassword, newPassword });
      open = false;
      toast.success('Password changed. Other browsers are logged out.');
    } catch (error) {
      failure = errorMessage(error);
    }
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Title>Change password</Dialog.Title>
    <form onsubmit={submit} class="space-y-3">
      <div class="space-y-1.5">
        <Label for="current-password">Current password</Label>
        <Input
          id="current-password"
          type="password"
          bind:value={currentPassword}
          autocomplete="current-password"
          required
        />
      </div>
      <div class="space-y-1.5">
        <Label for="new-password">New password</Label>
        <Input
          id="new-password"
          type="password"
          bind:value={newPassword}
          autocomplete="new-password"
          required
        />
      </div>
      <div class="space-y-1.5">
        <Label for="repeated-password">New password again</Label>
        <Input
          id="repeated-password"
          type="password"
          bind:value={repeated}
          autocomplete="new-password"
          required
        />
      </div>
      {#if failure}
        <p role="alert" class="text-destructive">{failure}</p>
      {/if}
      <Button type="submit">Change password</Button>
    </form>
  </Dialog.Content>
</Dialog.Root>
