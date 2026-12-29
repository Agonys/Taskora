<!-- Warns at the top of a project's pages that its files take most or all of its total storage. -->
<script lang="ts">
  import { api, unwrap } from '#lib/shared/api/client.ts';
  import { createResource, keepFresh } from '#lib/shared/api/resource.svelte.ts';
  import LimitNotice from '#lib/shared/components/LimitNotice.svelte';
  import { formatSize } from '#lib/shared/format.ts';
  import { limitState } from '#lib/shared/limitState.ts';

  type Props = { projectKey: string; projectName: string };

  const { projectKey, projectName }: Props = $props();

  const uploadLimits = createResource(() =>
    unwrap(api.GET('/api/projects/{key}/upload-limits', { params: { path: { key: projectKey } } })),
  );
  // Agents upload and delete at any time, so this is asked again like the tickets are.
  keepFresh(uploadLimits.refresh);

  const storage = $derived.by(() => {
    if (!uploadLimits.data) return undefined;
    const used = uploadLimits.data.usage.storageBytes;
    const limit = uploadLimits.data.limits.maxStorageBytes;

    return { used, limit, state: limitState(used, limit) };
  });
</script>

{#if storage && storage.state !== 'below'}
  <div class="mb-3">
    <LimitNotice isFull={storage.state === 'full'}>
      <strong class="font-semibold">
        {projectName}
        {storage.state === 'full' ? 'has no storage left.' : 'is running out of storage.'}
      </strong>
      {formatSize(storage.used)} of {formatSize(storage.limit)} used by attachments.
      {storage.state === 'full'
        ? 'New files are refused until you delete some or raise the limit.'
        : 'Delete files or raise the limit.'}
    </LimitNotice>
  </div>
{/if}
