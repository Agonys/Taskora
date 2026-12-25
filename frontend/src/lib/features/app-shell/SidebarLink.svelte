<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { ticketView } from '#lib/shared/navigation/ticketView.svelte.ts';
  import type { NavigationLink } from './navigation.ts';

  type Props = { link: NavigationLink; count?: number | undefined };

  const { link, count }: Props = $props();

  // The ticket popup counts as part of the view it opened over.
  const isCurrent = $derived(
    page.route.id === link.route ||
      (page.route.id === '/(app)/(tickets)/tickets/[key]' && link.route === ticketView.last),
  );
</script>

<a
  href={resolve(link.route)}
  aria-current={isCurrent ? 'page' : undefined}
  class="flex shrink-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-semibold aria-[current=page]:text-sidebar-accent-foreground"
>
  <link.icon class="size-4" aria-hidden="true" />
  {link.label}
  {#if count}
    <span class="ml-auto rounded-full bg-amber-400/15 px-1.5 text-xs font-semibold text-amber-300">
      {count}
    </span>
  {/if}
</a>
