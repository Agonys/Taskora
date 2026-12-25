<script lang="ts">
  import type { Snippet } from 'svelte';
  import Sidebar from './Sidebar.svelte';
  import TopBar from './TopBar.svelte';

  type Props = {
    children: Snippet;
    projectSwitcher: Snippet;
    userMenu: Snippet;
    waitingCount: number;
  };

  const { children, projectSwitcher, userMenu, waitingCount }: Props = $props();
</script>

<div class="flex h-dvh flex-col">
  <TopBar {userMenu} />

  <div class="flex min-h-0 flex-1 flex-col md:flex-row">
    <Sidebar {projectSwitcher} {waitingCount} />

    <main class="min-w-0 flex-1 overflow-auto p-4">
      {@render children()}
    </main>
  </div>
</div>
