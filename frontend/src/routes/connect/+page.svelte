<script lang="ts">
  import { ConnectPage } from '#lib/features/tokens/index.ts';
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();
</script>

<ConnectPage request={data.request} />
