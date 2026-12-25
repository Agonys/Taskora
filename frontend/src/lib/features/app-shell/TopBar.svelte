<script lang="ts">
  import { resolve } from '$app/paths';
  import { logoUrl } from '#lib/shared/logo.ts';
</script>

<header class="flex h-14 shrink-0 items-center border-b px-4">
  <a href={resolve('/board')} class="flex items-center gap-2 font-bold">
    <img src={logoUrl} alt="" class="size-6" />
    Taskora
  </a>
</header>
