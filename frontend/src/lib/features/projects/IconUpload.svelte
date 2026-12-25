<script lang="ts">
  import Upload from '@lucide/svelte/icons/upload';
  import { toast } from 'svelte-sonner';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { MAX_ICON_BYTES } from './look.ts';
  import { projectStore } from './projectStore.svelte.ts';

  type Props = { project: Schemas['Project'] };

  const { project }: Props = $props();

  let input = $state<HTMLInputElement>();

  async function upload() {
    const file = input?.files?.[0];
    if (!input || !file) return;

    // So that picking the same file again is noticed.
    input.value = '';
    if (file.size > MAX_ICON_BYTES) {
      toast.error(`${file.name} is over the limit of 256 KB.`);
      return;
    }
    await projectStore.uploadIcon(project.key, file);
  }
</script>

<div class="space-y-1.5">
  <input
    bind:this={input}
    type="file"
    accept=".svg,.png,.webp,image/svg+xml,image/png,image/webp"
    class="hidden"
    onchange={upload}
  />
  <Button variant="outline" size="sm" onclick={() => input?.click()}>
    <Upload aria-hidden="true" />
    {project.iconImage ? 'Replace your image' : 'Upload an image'}
  </Button>
  <p class="text-xs text-muted-foreground">
    SVG, PNG or WebP up to 256 KB. A very dark one takes the project's color.
  </p>
</div>
