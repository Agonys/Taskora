<script lang="ts">
  import { resolve } from '$app/paths';
  import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { createResource, keepFresh } from '#lib/shared/api/resource.svelte.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import * as NativeSelect from '#lib/shared/components/ui/native-select/index.js';
  import ProjectAccessPicker from '#lib/shared/project-access/ProjectAccessPicker.svelte';
  import { isChosen, NO_ACCESS } from '#lib/shared/project-access/projectAccess.ts';
  import NewTokenSecret from './NewTokenSecret.svelte';
  import TokenTable from './TokenTable.svelte';

  const tokens = createResource(() => unwrap(api.GET('/api/tokens')));
  keepFresh(tokens.refresh);
  const projects = createResource(() => unwrap(api.GET('/api/projects')));
  keepFresh(projects.refresh);

  let name = $state('');
  let role = $state<Schemas['TokenRole']>('worker');
  let projectAccess = $state.raw(NO_ACCESS);
  let created = $state<Schemas['CreatedToken']>();

  async function create(event: SubmitEvent) {
    event.preventDefault();
    await attempt(async () => {
      created = await unwrap(api.POST('/api/tokens', { body: { name, role, projectAccess } }));
      name = '';
      projectAccess = NO_ACCESS;
    });
    await tokens.refresh();
  }

  async function setAccess(id: number, access: Schemas['ProjectAccess']): Promise<boolean> {
    const worked = await attempt(() =>
      unwrap(
        api.PUT('/api/tokens/{id}/project-access', { params: { path: { id } }, body: access }),
      ),
    );
    await tokens.refresh();

    return worked;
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
    An orchestrator may change everything; a worker may only read and comment. An agent sees only
    the projects you choose for it.
  </p>
  <p class="text-sm text-muted-foreground">
    Agents that can open a browser connect by signing in: see “Connect an agent” in
    <a href={resolve('/(app)/projects')} class="text-primary hover:underline">Projects</a>. Create a
    token by hand for unattended runs and other clients, and never give a worker the orchestrator's.
  </p>

  <form onsubmit={create} class="space-y-4 rounded-lg border bg-card p-4">
    <div class="flex flex-wrap items-end gap-3">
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
    </div>
    {#if projects.data}
      <ProjectAccessPicker projects={projects.data} bind:value={projectAccess} />
    {/if}
    <Button type="submit" disabled={!isChosen(projectAccess)}>Create token</Button>
  </form>

  {#if created}
    <NewTokenSecret token={created} onDone={() => (created = undefined)} />
  {/if}

  {#if tokens.error || projects.error}
    <p role="alert" class="text-sm text-destructive">{tokens.error ?? projects.error}</p>
  {/if}

  {#if tokens.data?.length}
    <TokenTable
      tokens={tokens.data}
      projects={projects.data ?? []}
      onSetAccess={setAccess}
      onRevoke={revoke}
    />
  {:else if tokens.data}
    <p class="text-sm text-muted-foreground">No tokens or connected agents yet.</p>
  {/if}
</div>
