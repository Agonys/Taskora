<script lang="ts">
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { Badge } from '#lib/shared/components/ui/badge/index.js';
  import { Checkbox } from '#lib/shared/components/ui/checkbox/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';

  type Props = { projects: Schemas['Project'][]; value: Schemas['ProjectAccess'] };

  let { projects, value = $bindable() }: Props = $props();

  function chooseAll(allProjects: boolean) {
    value = { allProjects, projects: [] };
  }

  function choose(key: string, chosen: boolean) {
    const others = value.projects.filter((other) => other !== key);
    value = { allProjects: false, projects: chosen ? [...others, key] : others };
  }
</script>

<fieldset class="space-y-3">
  <legend class="mb-2 text-sm font-medium">Projects</legend>
  <Label class="items-start">
    <Checkbox checked={value.allProjects} onCheckedChange={chooseAll} />
    <span class="space-y-1">
      <span class="block">All projects</span>
      <span class="block text-xs font-normal text-muted-foreground">
        Includes projects you create later.
      </span>
    </span>
  </Label>
  {#if projects.length}
    <div class="max-h-56 space-y-3 overflow-y-auto border-t pt-3 pl-1">
      {#each projects as project (project.key)}
        <Label>
          <Checkbox
            checked={value.allProjects || value.projects.includes(project.key)}
            disabled={value.allProjects}
            onCheckedChange={(chosen: boolean) => {
              choose(project.key, chosen);
            }}
          />
          <span class="w-16 text-muted-foreground">{project.key}</span>
          <span>{project.name}</span>
          {#if project.archived}<Badge variant="secondary">Archived</Badge>{/if}
        </Label>
      {/each}
    </div>
  {/if}
</fieldset>
