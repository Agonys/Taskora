<script lang="ts">
  import Copy from '@lucide/svelte/icons/copy';
  import { toast } from 'svelte-sonner';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { copyText } from '#lib/shared/copyText.ts';

  type Props = { token: Schemas['CreatedToken']; onDone: () => void };

  const { token, onDone }: Props = $props();

  async function copy() {
    try {
      await copyText(token.secret);
      toast.success('Token copied.');
    } catch {
      toast.error('The browser refused to copy. Select the token and copy it by hand.');
    }
  }
</script>

<section class="space-y-2 rounded-lg border border-primary bg-card p-4">
  <h2 class="font-semibold">New token “{token.name}”</h2>
  <p class="text-sm text-muted-foreground">Copy it now. It is not shown again.</p>
  <div class="flex flex-wrap items-center gap-2">
    <code data-testid="token-secret" class="rounded-md bg-muted px-2 py-1 text-sm break-all">
      {token.secret}
    </code>
    <Button size="sm" onclick={copy}><Copy aria-hidden="true" /> Copy</Button>
    <Button size="sm" variant="ghost" onclick={onDone}>Done</Button>
  </div>
</section>
