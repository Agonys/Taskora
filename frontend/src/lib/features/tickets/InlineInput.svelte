<script lang="ts">
  import type { HTMLInputTypeAttribute } from 'svelte/elements';
  import { Input } from '#lib/shared/components/ui/input/index.js';

  type Props = {
    id: string;
    value: string;
    type?: Exclude<HTMLInputTypeAttribute, 'file'>;
    disabled: boolean;
    onSave: (value: string) => Promise<boolean>;
  };

  const { id, value, type = 'text', disabled, onSave }: Props = $props();

  // What was typed and not yet saved; it wins over refreshed values.
  let draft = $state<string>();

  async function save() {
    const sent = draft;
    if (sent === undefined) return;
    // A date field reports a change while the year is still being typed.
    if (type === 'date' && sent && sent < '1000') return;
    const worked = await onSave(sent);
    if (worked && draft === sent) draft = undefined;
  }
</script>

<Input
  {id}
  {type}
  {disabled}
  value={draft ?? value}
  oninput={(event: Event & { currentTarget: HTMLInputElement }) =>
    (draft = event.currentTarget.value)}
  onchange={save}
/>
