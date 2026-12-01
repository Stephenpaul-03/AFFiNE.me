export type StorageProvider =
  | { kind: 'local' }
  | { kind: 'personal'; serverId: string }
  | { kind: 'affine-cloud' };

export function storageProviderServerId(provider: StorageProvider) {
  return provider.kind === 'personal'
    ? provider.serverId
    : provider.kind === 'affine-cloud'
      ? 'affine-cloud'
      : undefined;
}

export function isOfficialAffineHost(host: string) {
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
    isOfficialAffineHost(url.hostname.replace(/\.$/, ''))
  ) {
    throw new Error('Enter the HTTP or HTTPS address of your AFFiNE server.');
  }
  return url.href.replace(/\/+$/, '');
}
