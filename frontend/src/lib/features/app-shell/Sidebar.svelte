<script lang="ts">
  import type { Snippet } from 'svelte';
  import { projectLinks, settingsLinks } from './navigation.ts';
  import SidebarLink from './SidebarLink.svelte';

  type Props = { projectSwitcher: Snippet; waitingCount: number };

  const { projectSwitcher, waitingCount }: Props = $props();
</script>

<!-- A column beside the content; on narrow screens, a row above it. -->
<aside
  class="flex shrink-0 gap-1 overflow-x-auto border-b bg-sidebar p-2 text-sidebar-foreground md:w-56 md:flex-col md:border-r md:border-b-0 md:p-3"
>
  {@render projectSwitcher()}

  <nav aria-label="Main" class="flex gap-1 md:flex-1 md:flex-col">
    {#each projectLinks as link (link.route)}
      <SidebarLink
        {link}
        count={link.route === '/(app)/(tickets)/waiting' ? waitingCount : undefined}
      />
    {/each}

    <div class="flex gap-1 md:mt-auto md:flex-col">
      {#each settingsLinks as link (link.route)}
        <SidebarLink {link} />
      {/each}
    </div>
  </nav>
</aside>
