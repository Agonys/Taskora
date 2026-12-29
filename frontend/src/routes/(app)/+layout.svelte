<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { AppShell } from '#lib/features/app-shell/index.ts';
  import { UserMenu } from '#lib/features/auth/index.ts';
  import { projectStore, ProjectSwitcher } from '#lib/features/projects/index.ts';
  import { waitingStore } from '#lib/features/tickets/index.ts';
  import { keepFresh } from '#lib/shared/api/resource.svelte.ts';
  import { labelStore } from '#lib/shared/labels/labelStore.svelte.ts';
  import type { LayoutProps } from './$types';

  const { data, children }: LayoutProps = $props();

  keepFresh(projectStore.refresh);
  keepFresh(waitingStore.refresh);
  keepFresh(labelStore.refresh);
</script>

<AppShell waitingCount={waitingStore.inProject(projectStore.current?.key).length}>
  {#snippet projectSwitcher()}
    <ProjectSwitcher />
  {/snippet}
  {#snippet userMenu()}
    <UserMenu name={data.user.name} onLogout={() => goto(resolve('/login'))} />
  {/snippet}
  {@render children()}
</AppShell>
