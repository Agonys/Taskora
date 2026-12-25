<script lang="ts">
  import type { Snippet } from 'svelte';
  import { resolve } from '$app/paths';
  import { logoUrl } from '#lib/shared/logo.ts';

  type Props = { userMenu: Snippet };

  const { userMenu }: Props = $props();
</script>

<header class="flex h-14 shrink-0 items-center justify-between border-b px-4">
  <a
    href={resolve('/(app)/(tickets)/board')}
    class="flex items-center gap-2 font-bold hover:text-primary"
  >
    <img src={logoUrl} alt="" class="size-6" />
    Taskora
  </a>
  {@render userMenu()}
</header>
