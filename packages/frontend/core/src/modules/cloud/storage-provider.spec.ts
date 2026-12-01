import { describe, expect, test } from 'vitest';

import { personalServerUrl, storageProviderServerId } from './storage-provider';

describe('storage providers', () => {
  test('local mode has no sync destination', () => {
    expect(storageProviderServerId({ kind: 'local' })).toBeUndefined();
  });

  test('provider selection preserves the upstream storage identifiers', () => {
    expect(storageProviderServerId({ kind: 'affine-cloud' })).toBe(
      'affine-cloud'
    );
    expect(
      storageProviderServerId({ kind: 'personal', serverId: 'existing' })
    ).toBe('existing');
  });

  test('normalizes a personal server address for registry lookups', () => {
    expect(personalServerUrl(' http://localhost:3010/ ')).toBe(
      'http://localhost:3010'
    );
    expect(personalServerUrl('https://example.org/affine/')).toBe(
      'https://example.org/affine'
    );
  });

  test.each([
    'https://app.affine.pro',
    'https://insider.affine.pro./',
    'https://affine.fail',
    'https://apple.getaffineapp.com',
    'https://user:pass@example.org',
    'https://example.org?token=x',
    'https://example.org/#route',
    'file:///workspace',
  ])('rejects an invalid or official personal server URL %s', url => {
    expect(() => personalServerUrl(url)).toThrow();
  });
});
