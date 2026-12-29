<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import { Combobox } from 'bits-ui';
  import { tick } from 'svelte';
  import { Input } from '#lib/shared/components/ui/input/index.js';
  import LabelChip from '#lib/shared/labels/LabelChip.svelte';
  import { labelStore } from '#lib/shared/labels/labelStore.svelte.ts';
  import { isSameName } from '#lib/shared/labels/names.ts';
  import { parseLabels } from './labels.ts';

  type Props = {
    id: string;
    projectKey: string;
    /** The labels already chosen, which aren't suggested again. */
    chosen: string[];
    /** What is typed and not yet added. */
    typed: string;
    disabled?: boolean;
    onAdd: (labels: string[]) => void;
  };

  let { id, projectKey, chosen, typed = $bindable(), disabled = false, onAdd }: Props = $props();

  let isOpen = $state(false);

  const text = $derived(typed.trim());
  const known = $derived(labelStore.inProject(projectKey).map((label) => label.name));
  const free = $derived(known.filter((name) => !chosen.some((other) => isSameName(name, other))));
  const exact = $derived(
    free.find((name) => name === text) ?? free.find((name) => isSameName(name, text)),
  );
  // What was typed comes first, so that Enter takes it and not a longer name that contains it.
  const isNew = $derived(text !== '' && !exact && !chosen.some((other) => isSameName(other, text)));
  const matches = $derived([
    ...(exact ? [exact] : []),
    ...free.filter((name) => name !== exact && name.toUpperCase().includes(text.toUpperCase())),
  ]);

  async function add(values: string[]) {
    const picked = values.filter((value) => !chosen.includes(value));
    if (!picked.length) return;
    // Only new text is split: an existing name may hold a comma.
    onAdd(picked.flatMap((value) => (known.includes(value) ? [value] : parseLabels(value))));
    typed = '';
    // The list stays open for the next pick. With nothing left to suggest it would only be
    // hidden, and come back once a label is removed.
    isOpen = free.some((name) => !picked.includes(name));
    if (!isOpen) return;

    // Bits goes on highlighting the picked item, which is gone, and the arrow keys stop working.
    // Telling it about the emptied field makes it highlight the first one again.
    await tick();
    document.getElementById(id)?.dispatchEvent(new Event('input', { bubbles: true }));
  }
</script>

<Combobox.Root type="multiple" value={chosen} onValueChange={add} bind:open={isOpen} {disabled}>
  <Combobox.Input
    {id}
    oninput={(event) => {
      typed = event.currentTarget.value;
      isOpen = true;
    }}
    onclick={() => (isOpen = true)}
  >
    <!-- The value is ours: Bits would leave the picked label standing in the field. -->
    {#snippet child({ props })}
      <Input {...props} value={typed} placeholder="Add a label" autocomplete="off" />
    {/snippet}
  </Combobox.Input>
  <!-- `isOpen` too: Bits would show a list again that was emptied while it was closing. -->
  {#if isOpen && (isNew || matches.length)}
    <Combobox.Portal>
      <Combobox.Content
        sideOffset={4}
        class="z-50 max-h-60 w-(--bits-combobox-anchor-width) overflow-y-auto rounded-lg border bg-popover p-1 text-sm text-popover-foreground shadow-md"
      >
        {#if isNew}
          <Combobox.Item
            value={text}
            label={text}
            class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 data-highlighted:bg-accent"
          >
            <Plus class="size-4" aria-hidden="true" />
            <span class="break-all">Add new label “{text}”</span>
          </Combobox.Item>
        {/if}
        {#each matches as name (name)}
          <Combobox.Item
            value={name}
            label={name}
            class="flex cursor-pointer items-center rounded-md px-2 py-1.5 data-highlighted:bg-accent"
          >
            <LabelChip label={name} of={projectKey} />
          </Combobox.Item>
        {/each}
      </Combobox.Content>
    </Combobox.Portal>
  {/if}
</Combobox.Root>
