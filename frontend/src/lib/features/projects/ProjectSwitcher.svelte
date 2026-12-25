<script lang="ts">
  import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
  import * as DropdownMenu from '#lib/shared/components/ui/dropdown-menu/index.js';
  import { projectStore } from './projectStore.svelte.ts';
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger
    class="flex w-44 shrink-0 items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-secondary md:w-full"
    aria-label="Current project"
  >
    <span class="size-5 shrink-0 rounded-sm bg-primary" aria-hidden="true"></span>
    <span class="flex-1 truncate font-semibold">{projectStore.current?.name ?? 'No project'}</span>
    <ChevronsUpDown class="size-4 text-muted-foreground" aria-hidden="true" />
  </DropdownMenu.Trigger>
  <DropdownMenu.Content align="start" class="w-52">
    {#if projectStore.active.length === 0}
      <DropdownMenu.Item disabled>No projects yet</DropdownMenu.Item>
    {/if}
    <DropdownMenu.RadioGroup
      value={projectStore.current?.key ?? ''}
      onValueChange={(key: string) => {
        projectStore.select(key);
      }}
    >
      {#each projectStore.active as project (project.key)}
        <DropdownMenu.RadioItem value={project.key}>
          <span class="truncate">{project.name}</span>
          <span class="text-xs text-muted-foreground">{project.key}</span>
        </DropdownMenu.RadioItem>
      {/each}
    </DropdownMenu.RadioGroup>
  </DropdownMenu.Content>
</DropdownMenu.Root>
