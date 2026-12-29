<!-- A filter with several choices: a list of checkboxes, showing what is ticked. -->
<script lang="ts" generics="Value extends string">
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import X from '@lucide/svelte/icons/x';
  import type { Snippet } from 'svelte';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as DropdownMenu from '#lib/shared/components/ui/dropdown-menu/index.js';

  // More than this would push the other filters around.
  const SHOWN = 2;

  type Props = {
    /** What is filtered by, such as "Status". */
    name: string;
    options: readonly Value[];
    selected: Value[];
    /** How an option is shown, in the list and on the button. */
    option: Snippet<[Value]>;
    emptyText?: string;
  };

  let { name, options, selected = $bindable(), option, emptyText = 'None' }: Props = $props();

  // In the order of the list, not of the clicks.
  const ticked = $derived(options.filter((value) => selected.includes(value)));

  // The checkboxes know their values only as strings.
  function select(values: string[]) {
    selected = options.filter((value) => values.includes(value));
  }
</script>

<div class="flex items-center gap-0.5">
  <DropdownMenu.Root>
    <DropdownMenu.Trigger>
      {#snippet child({ props })}
        <Button {...props} variant="outline">
          {#if ticked.length}
            <span class="text-muted-foreground">{name}:</span>
            {#each ticked.slice(0, SHOWN) as value (value)}
              <span class="max-w-40 truncate">{@render option(value)}</span>
            {/each}
            {#if ticked.length > SHOWN}
              <span class="text-muted-foreground">+{ticked.length - SHOWN}</span>
            {/if}
          {:else}
            Any {name.toLowerCase()}
          {/if}
          <ChevronDown class="text-muted-foreground" aria-hidden="true" />
        </Button>
      {/snippet}
    </DropdownMenu.Trigger>
    <DropdownMenu.Content class="w-56">
      <DropdownMenu.CheckboxGroup bind:value={() => selected, select}>
        {#each options as value (value)}
          <DropdownMenu.CheckboxItem {value}>
            <span class="min-w-0 break-all">{@render option(value)}</span>
          </DropdownMenu.CheckboxItem>
        {:else}
          <DropdownMenu.Item disabled>{emptyText}</DropdownMenu.Item>
        {/each}
      </DropdownMenu.CheckboxGroup>
    </DropdownMenu.Content>
  </DropdownMenu.Root>
  {#if ticked.length}
    <Button
      variant="ghost"
      size="icon"
      aria-label="Clear {name.toLowerCase()} filter"
      title="Clear {name.toLowerCase()} filter"
      onclick={() => (selected = [])}
    >
      <X aria-hidden="true" />
    </Button>
  {/if}
</div>
