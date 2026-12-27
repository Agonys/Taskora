<!-- Where an agent that signs in sends the user, to choose what it may do. -->
<script lang="ts">
  import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { createResource } from '#lib/shared/api/resource.svelte.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import { logoUrl } from '#lib/shared/logo.ts';
  import ProjectAccessPicker from '#lib/shared/project-access/ProjectAccessPicker.svelte';
  import { isChosen, NO_ACCESS } from '#lib/shared/project-access/projectAccess.ts';
  import RoleChoice from './RoleChoice.svelte';

  /** The query string the agent opened the page with. The server reads and checks it. */
  type Props = { request: string };

  const { request }: Props = $props();

  const client = createResource(() =>
    unwrap(api.GET('/api/connections/request', { params: { query: { request } } })),
  );
  const projects = createResource(() => unwrap(api.GET('/api/projects')));

  let name = $state('');
  let role = $state<Schemas['TokenRole']>();
  let projectAccess = $state.raw(NO_ACCESS);
  let isLeaving = $state(false);

  async function load() {
    await Promise.all([client.refresh(), projects.refresh()]);
    name = client.data?.clientName ?? '';
  }

  // Only once, so that nothing changes while the user chooses.
  void load();

  async function approve(event: SubmitEvent) {
    event.preventDefault();
    if (!role) return;

    const body = { request, name, role, projectAccess };
    isLeaving = true;
    isLeaving = await attempt(async () => {
      const { redirectUrl } = await unwrap(api.POST('/api/connections', { body }));
      window.location.assign(redirectUrl);
    });
  }

  function refuse(refusalUrl: string) {
    isLeaving = true;
    window.location.assign(refusalUrl);
  }
</script>

<main class="flex min-h-dvh items-center justify-center p-4">
  <div class="w-full max-w-lg space-y-5 rounded-xl border bg-card p-6">
    <h1 class="flex items-center gap-2 text-xl font-bold">
      <img src={logoUrl} alt="" class="size-7" />
      Connect an agent
    </h1>

    {#if client.error ?? projects.error}
      <p role="alert" class="text-sm text-destructive">{client.error ?? projects.error}</p>
    {:else if client.data && projects.data}
      {const { clientName, clientHost, redirectHost, refusalUrl } = $derived(client.data)}
      <div class="space-y-2 text-sm">
        <p><strong class="break-words">{clientName}</strong> wants to use Taskora.</p>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-muted-foreground">
          <dt>Published by</dt>
          <dd class="break-all text-foreground">{clientHost ?? 'unknown; it only gave a name'}</dd>
          <dt>Returns to</dt>
          <dd class="break-all text-foreground">{redirectHost}</dd>
        </dl>
        <p class="text-muted-foreground">
          Any program can use this name. Approve only if you have just started this sign-in
          yourself.
        </p>
      </div>

      <form onsubmit={approve} class="space-y-5">
        <ProjectAccessPicker projects={projects.data} bind:value={projectAccess} />
        <RoleChoice bind:value={role} />
        <div class="space-y-1.5">
          <Label for="connection-name">Name</Label>
          <Input id="connection-name" bind:value={name} required />
          <p class="text-xs text-muted-foreground">Signs what the agent writes.</p>
        </div>
        <div class="flex justify-end gap-2">
          <Button
            variant="ghost"
            disabled={isLeaving}
            onclick={() => {
              refuse(refusalUrl);
            }}
          >
            Refuse
          </Button>
          <Button type="submit" disabled={isLeaving || !role || !isChosen(projectAccess)}>
            Approve
          </Button>
        </div>
      </form>
    {/if}
  </div>
</main>
