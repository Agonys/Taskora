<script lang="ts">
  import * as AlertDialog from '#lib/shared/components/ui/alert-dialog/index.js';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Table from '#lib/shared/components/ui/table/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { formatDateTime } from '#lib/shared/format.ts';

  type Props = { tokens: Schemas['Token'][]; onRevoke: (id: number) => Promise<void> };

  const { tokens, onRevoke }: Props = $props();

  let toRevoke = $state<Schemas['Token']>();

  async function confirm() {
    const token = toRevoke;
    toRevoke = undefined;
    if (token) await onRevoke(token.id);
  }
</script>

<div class="rounded-lg border bg-card">
  <Table.Root>
    <Table.Header>
      <Table.Row>
        <Table.Head class="w-full">Name</Table.Head>
        <Table.Head>Role</Table.Head>
        <Table.Head>Created</Table.Head>
        <Table.Head>Status</Table.Head>
      </Table.Row>
    </Table.Header>
    <Table.Body>
      {#each tokens as token (token.id)}
        <Table.Row class={token.revokedAt ? 'text-muted-foreground' : ''}>
          <Table.Cell>{token.name}</Table.Cell>
          <Table.Cell class="capitalize">{token.role}</Table.Cell>
          <Table.Cell>{formatDateTime(token.createdAt)}</Table.Cell>
          <Table.Cell>
            {#if token.revokedAt}
              Revoked {formatDateTime(token.revokedAt)}
            {:else}
              <Button variant="destructive" size="sm" onclick={() => (toRevoke = token)}>
                Revoke
              </Button>
            {/if}
          </Table.Cell>
        </Table.Row>
      {/each}
    </Table.Body>
  </Table.Root>
</div>

<AlertDialog.Root
  open={toRevoke !== undefined}
  onOpenChange={(open) => {
    if (!open) toRevoke = undefined;
  }}
>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Revoke “{toRevoke?.name}”?</AlertDialog.Title>
      <AlertDialog.Description>
        The agent using it is refused from now on. This can't be undone.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <AlertDialog.Footer>
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action onclick={confirm}>Revoke token</AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
