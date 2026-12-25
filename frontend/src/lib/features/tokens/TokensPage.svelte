<script lang="ts">
  import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { createResource, keepFresh } from '#lib/shared/api/resource.svelte.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import * as NativeSelect from '#lib/shared/components/ui/native-select/index.js';
  import NewTokenSecret from './NewTokenSecret.svelte';
  import TokenTable from './TokenTable.svelte';

  const tokens = createResource(() => unwrap(api.GET('/api/tokens')));
  keepFresh(tokens.refresh);

  let name = $state('');
  let role = $state<Schemas['TokenRole']>('worker');
  let created = $state<Schemas['CreatedToken']>();

  async function create(event: SubmitEvent) {
    event.preventDefault();
    await attempt(async () => {
      created = await unwrap(api.POST('/api/tokens', { body: { name, role } }));
      name = '';
    });
    await tokens.refresh();
  }

  async function revoke(id: number) {
    await attempt(() => unwrap(api.DELETE('/api/tokens/{id}', { params: { path: { id } } })));
    if (created?.id === id) created = undefined;
    await tokens.refresh();
  }
</script>

<div class="mx-auto max-w-4xl space-y-4">
  <h1 class="text-2xl font-bold">Tokens</h1>
  <p class="text-sm text-muted-foreground">
    Agents reach Taskora with a token. An orchestrator may change everything; a worker may only read
    and comment. Never give a worker the orchestrator's token.
  </p>

  <form onsubmit={create} class="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
    <div class="min-w-48 flex-1 space-y-1.5">
      <Label for="token-name">Name</Label>
      <Input id="token-name" bind:value={name} required />
    </div>
    <div class="space-y-1.5">
      <Label for="token-role">Role</Label>
      <NativeSelect.Root id="token-role" bind:value={role}>
        <NativeSelect.Option value="worker">Worker</NativeSelect.Option>
        <NativeSelect.Option value="orchestrator">Orchestrator</NativeSelect.Option>
      </NativeSelect.Root>
    </div>
    <Button type="submit">Create token</Button>
  </form>

  {#if created}
    <NewTokenSecret token={created} onDone={() => (created = undefined)} />
  {/if}

  {#if tokens.error}
    <p role="alert" class="text-sm text-destructive">{tokens.error}</p>
  {/if}

  {#if tokens.data?.length}
    <TokenTable tokens={tokens.data} onRevoke={revoke} />
  {:else if tokens.data}
    <p class="text-sm text-muted-foreground">No tokens yet.</p>
  {/if}
</div>
