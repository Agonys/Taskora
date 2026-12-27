<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { LoginForm, SetupForm } from '#lib/features/auth/index.ts';
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();

  // Back to where the visitor was headed, but never to another site.
  function continueToApp() {
    const next = page.url.searchParams.get('next') ?? '';
    const target = URL.parse(next, page.url.origin);
    const isOwnPage = next.startsWith('/') && target?.origin === page.url.origin;
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- `next` is a resolved path
    void goto(isOwnPage ? target.pathname + target.search : resolve('/(app)/(tickets)/board'));
  }
</script>

{#if data.setup.needed}
  <SetupForm userName={data.setup.userName} onSetUp={continueToApp} />
{:else}
  <LoginForm onLogin={continueToApp} />
{/if}
