import { Button, RowInput } from '@affine/component';
import {
  SettingHeader,
  SettingRow,
  SettingWrapper,
} from '@affine/component/setting-components';
import {
  AuthService,
  RealtimeService,
  ServersService,
  StorageProviderService,
} from '@affine/core/modules/cloud';
import { storageProviderServerId } from '@affine/core/modules/cloud/storage-provider';
import { GlobalDialogService } from '@affine/core/modules/dialogs';
import { useLiveData, useService } from '@toeverything/infra';
import { useState } from 'react';

export function StorageSyncSettings() {
  const storage = useService(StorageProviderService);
  const servers = useService(ServersService);
  const dialogs = useService(GlobalDialogService);
  const realtime = useService(RealtimeService);
  const activeServerId = storageProviderServerId(storage.provider);
  const configuredServers = useLiveData(servers.servers$);
  const activeServer = configuredServers.find(
    server => server.id === activeServerId
  );
  const status = useLiveData(
    activeServer?.scope.get(AuthService).session.status$
  );
  const testingServer = useLiveData(activeServer?.isConfigRevalidating$);
  const connectionError = useLiveData(realtime.connectionError$);
  const [kind, setKind] = useState(storage.provider.kind);
  const [address, setAddress] = useState(
    storage.provider.kind === 'personal' ? (activeServer?.baseUrl ?? '') : ''
  );
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const unchanged =
    kind === storage.provider.kind &&
    (kind !== 'personal' || address === activeServer?.baseUrl);

  async function run(test: boolean) {
    setBusy(true);
    setMessage('');
    try {
      if (kind === 'personal') {
        if (test) {
          const info = await servers.testPersonalServer(address);
          setMessage(
            `Connected to ${info.name || 'AFFiNE server'} (${info.version}).`
          );
        } else {
          await servers.selectPersonalServer(address);
        }
      } else if (!test) {
        storage.select({ kind });
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Could not connect to the server.'
      );
    } finally {
      setBusy(false);
    }
  }

  const connectionStatus =
    storage.provider.kind === 'local'
      ? 'Remote synchronization is off.'
      : !activeServer
        ? 'No server configured.'
        : connectionError?.endpoint === activeServer.baseUrl
          ? 'Connection lost. AFFiNE will retry while the workspace is open.'
          : testingServer
            ? 'Checking server connection…'
            : status === 'authenticated'
              ? 'Signed in. Open a workspace on this server to synchronize it.'
              : 'Sign in to synchronize workspaces.';

  return (
    <>
      <SettingHeader title="Storage & Sync" />
      <SettingWrapper title="Storage provider">
        <SettingRow
          name="Provider"
          desc="Changing providers reloads AFFiNE. Workspaces stay with their original providers. Downloaded content remains available when sync is off."
        >
          <select
            aria-label="Storage provider"
            value={kind}
            disabled={busy}
            onChange={event => {
              const value = event.currentTarget.value;
              if (
                value === 'local' ||
                value === 'personal' ||
                value === 'affine-cloud'
              ) {
                setKind(value);
                setMessage('');
              }
            }}
          >
            <option value="local">Local Only</option>
            <option value="personal">Personal Server</option>
            <option value="affine-cloud">AFFiNE Cloud</option>
          </select>
        </SettingRow>
        {kind === 'personal' && (
          <SettingRow name="Server address">
            <RowInput
              aria-label="Server address"
              value={address}
              placeholder="https://affine.example.com"
              disabled={busy}
              onChange={value => {
                setAddress(value);
                setMessage('');
              }}
            />
            <Button
              disabled={busy || !address.trim()}
              onClick={() => void run(true)}
            >
              Test connection
            </Button>
          </SettingRow>
        )}
        <SettingRow name="Connection" desc={connectionStatus}>
          {activeServer && status !== 'authenticated' && (
            <Button
              onClick={() =>
                dialogs.open('sign-in', { server: activeServer.baseUrl })
              }
            >
              Sign in
            </Button>
          )}
          <Button
            variant="primary"
            disabled={
              busy || unchanged || (kind === 'personal' && !address.trim())
            }
            onClick={() => void run(false)}
          >
            Apply and reload
          </Button>
        </SettingRow>
        {message && <p role="status">{message}</p>}
      </SettingWrapper>
    </>
  );
}
