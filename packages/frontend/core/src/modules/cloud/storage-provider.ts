export type StorageProvider =
  | { kind: 'local' }
  | { kind: 'personal'; serverId: string };

export function storageProviderServerId(provider: StorageProvider) {
  return provider.kind === 'personal' ? provider.serverId : undefined;
}

export function isOfficialAffineHost(host: string) {
  host = host.toLowerCase().replace(/\.$/, '');
  return ['affine.pro', 'affine.fail', 'getaffineapp.com'].some(
    domain => host === domain || host.endsWith(`.${domain}`)
  );
}

export function personalServerUrl(address: string) {
  const url = new URL(address.trim());
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.hostname === 'local.invalid' ||
    isOfficialAffineHost(url.hostname)
  ) {
    throw new Error('Enter the HTTP or HTTPS address of your AFFiNE server.');
  }
  return url.href.replace(/\/+$/, '');
}

export function restoreStorageProvider(
  saved: StorageProvider | { kind: 'affine-cloud' } | undefined,
  personalServers: { id: string; baseUrl: string }[],
  selfHosted: boolean,
  legacyPersonalId?: string
): StorageProvider {
  if (saved?.kind === 'local' || saved?.kind === 'affine-cloud')
    return { kind: 'local' };
  const id =
    saved?.kind === 'personal'
      ? saved.serverId
      : selfHosted
        ? 'affine-cloud'
        : legacyPersonalId;
  if (selfHosted && id === 'affine-cloud')
    return { kind: 'personal', serverId: id };
  const server = personalServers.find(
    server => server.id === id && server.id !== 'affine-cloud'
  );
  if (server) {
    try {
      personalServerUrl(server.baseUrl);
      return { kind: 'personal', serverId: server.id };
    } catch {
      // Invalid or official server: do not start synchronization.
    }
  }
  return { kind: 'local' };
}
