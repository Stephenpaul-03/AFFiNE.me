import { describe, expect, test } from 'vitest';

import {
  personalServerUrl,
  restoreStorageProvider,
  storageProviderServerId,
} from './storage-provider';

describe('storage providers', () => {
  test('local mode has no sync destination', () => {
    expect(storageProviderServerId({ kind: 'local' })).toBeUndefined();
  });

  test('provider selection preserves the upstream storage identifiers', () => {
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

describe('legacy provider migration', () => {
  test('retires hosted cloud selection and preserves explicitly selected personal servers', () => {
    const servers = [{ id: 'mine', baseUrl: 'https://self.example' }];
    expect(
      restoreStorageProvider({ kind: 'affine-cloud' }, servers, false)
    ).toEqual({ kind: 'local' });
    expect(
      restoreStorageProvider(
        { kind: 'personal', serverId: 'mine' },
        servers,
        false
      )
    ).toEqual({ kind: 'personal', serverId: 'mine' });
    expect(
      restoreStorageProvider({ kind: 'personal', serverId: 'mine' }, [], false)
    ).toEqual({ kind: 'local' });
  });
  test('rejects old official cloud URLs even when saved as personal', () => {
    expect(
      restoreStorageProvider(
        { kind: 'personal', serverId: 'mine' },
        [{ id: 'mine', baseUrl: 'https://app.affine.pro' }],
        false
      )
    ).toEqual({ kind: 'local' });
  });
  test('retains same-origin self-hosted web deployment', () => {
    expect(restoreStorageProvider(undefined, [], true)).toEqual({
      kind: 'personal',
      serverId: 'affine-cloud',
    });
  });
});
