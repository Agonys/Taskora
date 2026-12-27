<!-- The first visit to a new install: chooses the password of its only user. -->
<script lang="ts">
  import { errorMessage } from '#lib/shared/api/errors.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import { logoUrl } from '#lib/shared/logo.ts';
  import { setUp } from './session.ts';

  type Props = { userName: string; onSetUp: () => void };

  const { userName, onSetUp }: Props = $props();

  let password = $state('');
  let repeated = $state('');
  let failure = $state('');
  let isSending = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (password !== repeated) {
      failure = 'The passwords differ.';
      return;
    }

    isSending = true;
    failure = '';
    try {
      await setUp({ password });
      onSetUp();
    } catch (error) {
      failure = errorMessage(error);
    } finally {
      isSending = false;
    }
  }
</script>

<main class="flex min-h-dvh items-center justify-center p-4">
  <form onsubmit={submit} class="w-full max-w-sm space-y-4 rounded-xl border bg-card p-6">
    <h1 class="flex items-center gap-2 text-xl font-bold">
      <img src={logoUrl} alt="" class="size-7" />
      Welcome to Taskora
    </h1>
    <p class="text-sm text-muted-foreground">Choose the password you will log in with.</p>

    <!-- Shown so it is known later, and so password managers save it with the password. -->
    <div class="space-y-1.5">
      <Label for="name">Name</Label>
      <Input id="name" value={userName} autocomplete="username" readonly />
    </div>
    <div class="space-y-1.5">
      <Label for="password">Password</Label>
      <Input
        id="password"
        type="password"
        bind:value={password}
        autocomplete="new-password"
        required
      />
    </div>
    <div class="space-y-1.5">
      <Label for="repeated-password">Password again</Label>
      <Input
        id="repeated-password"
        type="password"
        bind:value={repeated}
        autocomplete="new-password"
        required
      />
    </div>

    {#if failure}
      <p role="alert" class="text-sm text-destructive">{failure}</p>
    {/if}

    <Button type="submit" class="w-full" disabled={isSending}>Set password</Button>
  </form>
</main>
