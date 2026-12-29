<script lang="ts">
  import Ban from '@lucide/svelte/icons/ban';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { CHOICE } from '#lib/shared/colors/choice.ts';
  import { ICONS, isPresetIcon, LUCIDE_PREFIX } from './look.ts';
  import LucideNameForm from './LucideNameForm.svelte';
  import ProjectMark from './ProjectMark.svelte';
  import IconUpload from './IconUpload.svelte';
  import { projectStore } from './projectStore.svelte.ts';

  type Props = { project: Schemas['Project'] };

  const { project }: Props = $props();

  // `null` is no icon, which the API takes as such.
  const presets = [null, ...(Object.keys(ICONS) as Schemas['ProjectIcon'][])];

  // What is shown as picked. It follows the project, and goes back to it when a save fails.
  let chosen = $derived(project.icon);
  // The uploaded image and the Lucide icon in use are choices too.
  const own = $derived([
    ...(project.iconImage ? ['image'] : []),
    ...(project.icon?.startsWith(LUCIDE_PREFIX) ? [project.icon] : []),
  ]);
  const icons = $derived([...presets, ...own]);

  function labelOf(icon: string | null): string {
    if (icon === null) return 'No icon';
    if (isPresetIcon(icon)) return ICONS[icon].label;

    return icon === 'image' ? 'Your image' : icon.slice(LUCIDE_PREFIX.length);
  }

  async function save(icon: string | null) {
    chosen = icon;
    if (!(await projectStore.update(project.key, { icon }))) chosen = project.icon;
  }
</script>

<fieldset disabled={project.archived} class="space-y-3">
  <legend class="mb-1.5 text-sm font-medium">Icon</legend>
  <div class="flex flex-wrap gap-0.5">
    {#each icons as icon (icon)}
      <label class={CHOICE} title={labelOf(icon)}>
        <input
          type="radio"
          name="icon"
          class="sr-only"
          aria-label={labelOf(icon)}
          checked={chosen === icon}
          onchange={() => save(icon)}
        />
        {#if icon === null}
          <Ban class="size-5" aria-hidden="true" />
        {:else if isPresetIcon(icon)}
          {const Icon = $derived(ICONS[icon].icon)}
          <Icon class="size-5" aria-hidden="true" />
        {:else}
          <ProjectMark project={{ ...project, icon }} />
        {/if}
      </label>
    {/each}
  </div>

  <LucideNameForm onChoose={(name: string) => save(LUCIDE_PREFIX + name)} />
  <IconUpload {project} />
</fieldset>
