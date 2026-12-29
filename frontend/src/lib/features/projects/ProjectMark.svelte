<script lang="ts">
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { COLORS, isPresetColor } from '#lib/shared/colors/colors.ts';
  import { DEFAULT_COLOR, ICONS, isPresetIcon, LUCIDE_PREFIX } from './look.ts';
  import { loadLucideIcon } from './lucide.ts';

  type Props = { project?: Schemas['Project'] | undefined; class?: string };

  const { project, class: className = 'size-5' }: Props = $props();

  const icon = $derived(project?.icon ?? '');
  // A preset is drawn with its classes, one's own color with a style.
  const custom = $derived(
    project?.color && !isPresetColor(project.color) ? project.color : undefined,
  );
  const color = $derived(
    project?.color && isPresetColor(project.color) ? COLORS[project.color] : DEFAULT_COLOR,
  );
  const textClass = $derived(custom ? '' : color.text);
  const backgroundClass = $derived(custom ? '' : color.background);
  const image = $derived(icon === 'image' ? project?.iconImage : undefined);
  const lucide = $derived(
    icon.startsWith(LUCIDE_PREFIX) ? loadLucideIcon(icon.slice(LUCIDE_PREFIX.length)) : undefined,
  );
</script>

{#snippet square()}
  <span
    class="shrink-0 rounded-sm {backgroundClass} {className}"
    style:background-color={custom}
    aria-hidden="true"
  ></span>
{/snippet}

<!-- The square beside a project's name, or its icon in the same place and color. -->
{#if image?.tinted}
  <!-- The image's shape, filled with the project's color. -->
  <span
    class="shrink-0 {backgroundClass} {className}"
    style:background-color={custom}
    style:mask="url('{image.url}') center / contain no-repeat"
    aria-hidden="true"
  ></span>
{:else if image}
  <img src={image.url} alt="" class="shrink-0 {className}" />
{:else if isPresetIcon(icon)}
  {const Icon = $derived(ICONS[icon].icon)}
  <Icon class="shrink-0 {textClass} {className}" style={custom && `color: ${custom}`} />
{:else if lucide}
  {#await lucide}
    <span class="shrink-0 {className}" aria-hidden="true"></span>
  {:then Icon}
    {#if Icon}
      <Icon class="shrink-0 {textClass} {className}" style={custom && `color: ${custom}`} />
    {:else}
      {@render square()}
    {/if}
  {/await}
{:else}
  {@render square()}
{/if}
