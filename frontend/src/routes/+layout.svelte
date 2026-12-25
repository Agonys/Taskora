<script lang="ts">
  import '../app.css';
  import { ModeWatcher, setMode } from 'mode-watcher';
  import { onMount } from 'svelte';
  import { AppShell } from '#lib/features/app-shell/index.ts';
  import { Toaster } from '#lib/shared/components/ui/sonner/index.js';
  import { logoUrl } from '#lib/shared/logo.ts';
  import type { LayoutProps } from './$types';

  const { children }: LayoutProps = $props();

  // `defaultMode` alone isn't enough: mode-watcher has already stored "system" when it reads it,
  // which would turn the app light on a light system. This runs after ModeWatcher has mounted.
  onMount(() => {
    setMode('dark');
  });
</script>

<svelte:head>
  <title>Taskora</title>
  <link rel="icon" type="image/svg+xml" href={logoUrl} />
</svelte:head>

<ModeWatcher defaultMode="dark" track={false} />
<Toaster />

<AppShell>
  {@render children()}
</AppShell>
