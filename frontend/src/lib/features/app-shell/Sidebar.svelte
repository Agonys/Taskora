<script lang="ts">
  import { projectLinks, settingsLinks } from './navigation.ts';
  import SidebarLink from './SidebarLink.svelte';
</script>

<!-- A column beside the content; on narrow screens, a row above it. -->
<aside
  class="flex shrink-0 gap-1 overflow-x-auto border-b bg-sidebar p-2 text-sidebar-foreground md:w-56 md:flex-col md:border-r md:border-b-0 md:p-3"
>
  <!-- Stands in until projects can be loaded. -->
  <div class="hidden items-center gap-2 px-2 py-1 md:flex">
    <span class="size-5 shrink-0 rounded-sm bg-primary" aria-hidden="true"></span>
    <span class="truncate font-semibold">No project</span>
  </div>

  <nav aria-label="Main" class="flex gap-1 md:flex-1 md:flex-col">
    {#each projectLinks as link (link.route)}
      <SidebarLink {link} />
    {/each}

    <div class="flex gap-1 md:mt-auto md:flex-col">
      {#each settingsLinks as link (link.route)}
        <SidebarLink {link} />
      {/each}
    </div>
  </nav>
</aside>
