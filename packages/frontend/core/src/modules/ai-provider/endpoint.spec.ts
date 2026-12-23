import { afterEach, describe, expect, test, vi } from 'vitest';

import {
  listLocalModels,
  localCompletion,
  normalizeModelEndpoint,
} from './endpoint';

afterEach(() => vi.unstubAllGlobals());

describe('direct model requests', () => {
  test('discovers models without sending credentials to a redirect', async () => {
    const fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: [
              { id: 'test-model' },
              { id: 'test-model' },
              { id: 'other-model' },
            ],
          })
        )
    );
    vi.stubGlobal('fetch', fetch);
    await expect(
      listLocalModels('http://localhost:11434/v1/', 'key')
    ).resolves.toEqual(['other-model', 'test-model']);
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:11434/v1/models',
      expect.objectContaining({
        credentials: 'omit',
        redirect: 'error',
        headers: { Authorization: 'Bearer key' },
      })
    );
  });

  test('reads the text from split streaming events', async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":'));
        controller.enqueue(
          encoder.encode(
            '{"content":"first"}}]}\n\ndata: {"choices":[{"delta":{"content":" second"}}]}\n\ndata: [DONE]\n\n'
          )
        );
        controller.close();
      },
    });
    const fetch = vi.fn(
      async () =>
        new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
    );
    vi.stubGlobal('fetch', fetch);
    const parts = [];
    for await (const chunk of localCompletion(
      { endpoint: 'http://localhost:1234/v1', model: 'test' },
      '',
      [{ role: 'user', content: 'Write something.' }]
    ))
      parts.push(chunk);
    expect(parts).toEqual(['first', ' second']);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('never falls back when the configured server rejects the request', async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    const stream = localCompletion(
      { endpoint: 'https://models.example.org/v1', model: 'test' },
      '',
      [{ role: 'user', content: 'private text' }]
    );
    await expect(stream.next()).rejects.toThrow('HTTP 503');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('rejects stored URL credentials and cleartext keys to a remote device', () => {
    expect(() =>
      normalizeModelEndpoint('https://user:password@models.example.org/v1', '')
    ).toThrow();
    expect(() =>
      normalizeModelEndpoint('http://models.example.org/v1', 'key')
    ).toThrow('HTTPS');
  });
});
