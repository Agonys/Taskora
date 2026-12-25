<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import type { NavigationLink } from './navigation.ts';

  type Props = { link: NavigationLink };

  const { link }: Props = $props();

  // The ticket popup opens over the list, so it counts as part of it.
  const isCurrent = $derived(
    page.route.id === link.route ||
      (link.route === '/(app)/(tickets)/list' &&
        page.route.id === '/(app)/(tickets)/tickets/[key]'),
  );
</script>

<a
  href={resolve(link.route)}
  aria-current={isCurrent ? 'page' : undefined}
  class="flex shrink-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-semibold aria-[current=page]:text-sidebar-accent-foreground"
>
  <link.icon class="size-4" aria-hidden="true" />
  {link.label}
</a>
