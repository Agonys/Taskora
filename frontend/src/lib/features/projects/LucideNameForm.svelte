<script lang="ts">
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import { Label } from '#lib/shared/components/ui/label/index.js';
  import { loadLucideIcon, toLucideName } from './lucide.ts';

  type Props = { onChoose: (name: string) => Promise<void> };

  const { onChoose }: Props = $props();

  let typed = $state('');
  const name = $derived(toLucideName(typed));
  const found = $derived(name ? loadLucideIcon(name) : undefined);

  async function choose(event: SubmitEvent) {
    event.preventDefault();
    const chosen = name;
    // An unknown name is already explained below the field.
    if (chosen && (await loadLucideIcon(chosen))) await onChoose(chosen);
  }
</script>

<form onsubmit={choose} class="space-y-1.5">
  <Label for="lucide-name">
    <span>
      Any
      <a
        href="https://lucide.dev/icons/"
        target="_blank"
        rel="noreferrer"
        class="text-primary underline hover:text-primary/80"
      >
        Lucide icon
      </a>, by name
    </span>
  </Label>
  <div class="flex items-center gap-2">
    <Input id="lucide-name" bind:value={typed} placeholder="anchor" maxlength={57} />
    <span class="flex size-8 shrink-0 items-center justify-center">
      {#await found then Icon}
        {#if Icon}<Icon class="size-5" />{/if}
      {/await}
    </span>
    <Button type="submit" size="sm" disabled={!name}>Use icon</Button>
  </div>
  {#await found then Icon}
    {#if name && !Icon}
      <p role="status" class="text-sm text-destructive">There is no Lucide icon called "{name}".</p>
    {/if}
  {/await}
</form>
