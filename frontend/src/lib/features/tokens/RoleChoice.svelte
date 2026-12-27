<script lang="ts">
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { Label } from '#lib/shared/components/ui/label/index.js';

  type Props = { value: Schemas['TokenRole'] | undefined };

  let { value = $bindable() }: Props = $props();

  const ROLES = [
    {
      role: 'orchestrator',
      label: 'Orchestrator',
      rights: 'May change everything in these projects.',
    },
    { role: 'worker', label: 'Worker', rights: 'May only read, comment and add files.' },
  ] as const;
</script>

<fieldset class="space-y-3">
  <legend class="mb-2 text-sm font-medium">Role</legend>
  {#each ROLES as { role, label, rights } (role)}
    <Label class="items-start">
      <input
        type="radio"
        name="role"
        value={role}
        bind:group={value}
        class="size-4 accent-primary"
      />
      <span class="space-y-1">
        <span class="block">{label}</span>
        <span class="block text-xs font-normal text-muted-foreground">{rights}</span>
      </span>
    </Label>
  {/each}
</fieldset>
