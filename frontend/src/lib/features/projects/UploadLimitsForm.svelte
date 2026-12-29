<script lang="ts">
  import { toast } from 'svelte-sonner';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
  import { attempt, errorMessage } from '#lib/shared/api/errors.ts';
  import { fromFields, toFields, type LimitFields } from './uploadLimitFields.ts';

  type Props = { projectKey: string; onSaved: () => void };

  const { projectKey, onSaved }: Props = $props();

  const LABELS: Record<keyof LimitFields, string> = {
    maxFileMegabytes: 'Largest file size (MB)',
    uploadsPerWindow: 'Uploads per 10 minutes',
    maxFilesPerTicket: 'Files per ticket',
    maxStorageMegabytes: 'Total storage of the project (MB)',
  };
  const NAMES = Object.keys(LABELS) as (keyof LimitFields)[];

  let loaded = $state.raw<Schemas['ProjectUploadLimits']>();
  let fields = $state<LimitFields>();
  let loadError = $state<string>();

  const defaults = $derived(loaded && toFields(loaded.defaults));
  const largestMegabytes = $derived(
    loaded && toFields({ ...loaded.limits, maxFileBytes: loaded.largestMaxFileBytes }),
  );

  // Once, when the dialog opens, so that nothing overwrites what is being typed.
  async function load() {
    try {
      const params = { path: { key: projectKey } };
      loaded = await unwrap(api.GET('/api/projects/{key}/upload-limits', { params }));
      fields = toFields(loaded.limits);
    } catch (error) {
      loadError = errorMessage(error);
    }
  }

  void load();

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!fields) return;
    const body = fromFields(fields);
    const worked = await attempt(() =>
      unwrap(
        api.PUT('/api/projects/{key}/upload-limits', {
          params: { path: { key: projectKey } },
          body,
        }),
      ),
    );
    if (!worked) return;
    toast.success(`Upload limits of ${projectKey} saved.`);
    onSaved();
  }
</script>

{#if loadError}
  <p role="alert" class="text-sm text-destructive">{loadError}</p>
{:else if fields && defaults && largestMegabytes}
  <form onsubmit={save} class="space-y-4">
    {#each NAMES as name (name)}
      {const isFileSize = name === 'maxFileMegabytes'}
      <div class="space-y-1.5">
        <Label for="limit-{name}">{LABELS[name]}</Label>
        <Input
          id="limit-{name}"
          type="number"
          min="1"
          step="1"
          max={isFileSize ? largestMegabytes.maxFileMegabytes : undefined}
          aria-describedby="limit-{name}-default"
          bind:value={fields[name]}
          required
        />
        <p id="limit-{name}-default" class="text-xs text-muted-foreground">
          Default: {defaults[name]}{isFileSize
            ? `, at most ${largestMegabytes.maxFileMegabytes}`
            : ''}
        </p>
      </div>
    {/each}
    <div class="flex justify-between gap-2">
      <Button variant="outline" onclick={() => (fields = { ...defaults })}>Use defaults</Button>
      <Button type="submit">Save</Button>
    </div>
  </form>
{:else}
  <p class="text-sm text-muted-foreground">Loading…</p>
{/if}
