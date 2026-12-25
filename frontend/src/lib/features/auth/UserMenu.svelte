<script lang="ts">
  import KeyRound from '@lucide/svelte/icons/key-round';
  import LogOut from '@lucide/svelte/icons/log-out';
  import { attempt } from '#lib/shared/api/errors.ts';
  import * as DropdownMenu from '#lib/shared/components/ui/dropdown-menu/index.js';
  import ChangePasswordDialog from './ChangePasswordDialog.svelte';
  import { logOut } from './session.ts';

  type Props = { name: string; onLogout: () => void };

  const { name, onLogout }: Props = $props();

  let isChangingPassword = $state(false);

  async function leave() {
    if (await attempt(logOut)) onLogout();
  }
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger
    class="flex size-8 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white uppercase hover:bg-violet-500"
    aria-label="Account menu"
  >
    {name.slice(0, 2)}
  </DropdownMenu.Trigger>
  <DropdownMenu.Content align="end" class="w-48">
    <DropdownMenu.Group>
      <DropdownMenu.Label>{name}</DropdownMenu.Label>
      <DropdownMenu.Item onSelect={() => (isChangingPassword = true)}>
        <KeyRound aria-hidden="true" /> Change password
      </DropdownMenu.Item>
      <DropdownMenu.Item onSelect={leave}>
        <LogOut aria-hidden="true" /> Log out
      </DropdownMenu.Item>
    </DropdownMenu.Group>
  </DropdownMenu.Content>
</DropdownMenu.Root>

<ChangePasswordDialog bind:open={isChangingPassword} />
