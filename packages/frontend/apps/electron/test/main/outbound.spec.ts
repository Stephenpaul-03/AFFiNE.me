import type { Session } from 'electron';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { guardSession } from '../../src/main/security/outbound';

vi.mock('electron', () => ({
  BrowserWindow: { getFocusedWindow: () => null },
  dialog: { showMessageBox: vi.fn() },
}));

async function request(url: string, method = 'GET') {
  const onBeforeRequest = vi.fn();
  guardSession({ webRequest: { onBeforeRequest } } as unknown as Session);
  const listener = onBeforeRequest.mock.calls[0][0];
  return new Promise(resolve => {
    listener({ url, method, resourceType: 'script' }, resolve);
  });
}

afterEach(() => vi.unstubAllEnvs());

describe('desktop development network guard', () => {
  it.each([
    ['http://localhost:8080/index.html', 'GET', true],
    ['http://localhost:8080/assets/app.js', 'HEAD', true],
    ['ws://localhost:8080/ws', 'GET', true],
    ['http://localhost:8080/api/anything', 'GET', false],
    ['http://localhost:8080/graphql', 'GET', false],
    ['http://localhost:8080/index.html', 'POST', false],
    ['http://localhost:11434/api/tags', 'GET', false],
    ['http://localhost:8080.example.org/', 'GET', false],
    ['https://example.org/', 'GET', false],
    ['ws://localhost:8080/socket.io/', 'GET', false],
  ])('guards %s (%s)', async (url, method, allowed) => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('DEV_SERVER_URL', 'http://localhost:8080');
    expect(await request(url, method)).toEqual(allowed ? {} : { cancel: true });
  });

  it('does not exempt localhost in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DEV_SERVER_URL', 'http://localhost:8080');
    expect(await request('http://localhost:8080/')).toEqual({ cancel: true });
  });

  it('does not exempt a remote configured dev server', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('DEV_SERVER_URL', 'https://example.org');
    expect(await request('https://example.org/')).toEqual({ cancel: true });
  });
});
