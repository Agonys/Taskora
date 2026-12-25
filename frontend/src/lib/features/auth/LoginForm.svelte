<script lang="ts">
  import { errorMessage } from '#lib/shared/api/errors.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import { logoUrl } from '#lib/shared/logo.ts';
  import { logIn } from './session.ts';

  type Props = { onLogin: () => void };

  const { onLogin }: Props = $props();

  let name = $state('');
  let password = $state('');
  let failure = $state('');
  let isSending = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    isSending = true;
    failure = '';
    try {
      await logIn({ name, password });
      onLogin();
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
      Log in to Taskora
    </h1>

    <div class="space-y-1.5">
      <Label for="name">Name</Label>
      <Input id="name" bind:value={name} autocomplete="username" required />
    </div>
    <div class="space-y-1.5">
      <Label for="password">Password</Label>
      <Input
        id="password"
        type="password"
        bind:value={password}
        autocomplete="current-password"
        required
      />
    </div>

    {#if failure}
      <p role="alert" class="text-sm text-destructive">{failure}</p>
    {/if}

    <Button type="submit" class="w-full" disabled={isSending}>Log in</Button>
  </form>
</main>
