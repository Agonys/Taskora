<script lang="ts">
  import * as AlertDialog from '#lib/shared/components/ui/alert-dialog/index.js';
  import { Badge } from '#lib/shared/components/ui/badge/index.js';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Table from '#lib/shared/components/ui/table/index.js';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { formatDateTime } from '#lib/shared/format.ts';
  import { describeAccess } from '#lib/shared/project-access/projectAccess.ts';
  import EditAccessDialog from './EditAccessDialog.svelte';

  type Props = {
    tokens: Schemas['Token'][];
    projects: Schemas['Project'][];
    onSetAccess: (id: number, access: Schemas['ProjectAccess']) => Promise<boolean>;
    onRevoke: (id: number) => Promise<void>;
  };

  const { tokens, projects, onSetAccess, onRevoke }: Props = $props();

  /** Only a connection does, when the agent didn't use it for long or never finished signing in. */
  function hasExpired(token: Schemas['Token']): token is Schemas['Token'] & { expiresAt: string } {
    return token.expiresAt !== null && Date.parse(token.expiresAt) <= Date.now();
  }

  let toEdit = $state<Schemas['Token']>();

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
        <Table.Head>Projects</Table.Head>
        <Table.Head>Created</Table.Head>
        <Table.Head>Status</Table.Head>
      </Table.Row>
    </Table.Header>
    <Table.Body>
      {#each tokens as token (token.id)}
        <Table.Row class={token.revokedAt || hasExpired(token) ? 'text-muted-foreground' : ''}>
          <Table.Cell>
            {token.name}
            {#if token.kind === 'connection'}<Badge variant="secondary">Signed in</Badge>{/if}
          </Table.Cell>
          <Table.Cell class="capitalize">{token.role}</Table.Cell>
          <Table.Cell class="min-w-40 whitespace-normal">
            {describeAccess(token.projectAccess)}
          </Table.Cell>
          <Table.Cell>{formatDateTime(token.createdAt)}</Table.Cell>
          <Table.Cell>
            {#if token.revokedAt}
              Revoked {formatDateTime(token.revokedAt)}
            {:else if hasExpired(token)}
              Expired {formatDateTime(token.expiresAt)}
            {:else}
              <Button variant="ghost" size="sm" onclick={() => (toEdit = token)}>
                Edit access
              </Button>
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

{#if toEdit}
  {const token = $derived(toEdit)}
  <EditAccessDialog
    {token}
    {projects}
    onSave={(access: Schemas['ProjectAccess']) => onSetAccess(token.id, access)}
    onClose={() => (toEdit = undefined)}
  />
{/if}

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
      <AlertDialog.Action onclick={confirm}>Revoke</AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
