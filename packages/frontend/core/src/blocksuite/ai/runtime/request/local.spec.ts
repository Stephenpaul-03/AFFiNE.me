import { afterEach, expect, test, vi } from 'vitest';

import type {
  AIProviderSettingsService,
  LocalAISettings,
} from '../../../../modules/ai-provider/settings';
import { LocalAIRequest } from './local';

afterEach(() => vi.unstubAllGlobals());

test('local chat uses a selected endpoint and keeps history within the workspace', async () => {
  const settings: LocalAISettings = {
    kind: 'ollama',
    endpoint: 'http://localhost:11434/v1',
    model: 'test-model',
  };
  const service = {
    connection: () => ({ apiKey: '', signal: new AbortController().signal }),
  } as unknown as AIProviderSettingsService;
  const fetch = vi.fn(
    async (_url: string, _options: RequestInit) =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Local response' } }],
        }),
        { headers: { 'Content-Type': 'application/json' } }
      )
  );
  vi.stubGlobal('fetch', fetch);
  const runtime = new LocalAIRequest(service, settings);
  const session = await runtime.createSessionWithHistory({
    workspaceId: 'workspace',
    promptName: 'Chat With AFFiNE AI',
  });
  const stream = await runtime.executeAction('chat', {
    workspaceId: 'workspace',
    sessionId: session.sessionId,
    input: 'My selected text',
    stream: true,
  });
  const results = [];
  for await (const text of stream) results.push(text);
  expect(results).toEqual(['Local response']);
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    'http://localhost:11434/v1/chat/completions',
  ]);
  const requestBody = JSON.parse(fetch.mock.calls[0][1].body as string);
  expect(requestBody).toMatchObject({
    model: 'test-model',
    messages: [
      { role: 'system' },
      { role: 'user', content: 'My selected text' },
    ],
  });
  const history = await runtime.getSession('workspace', session.sessionId);
  expect(history?.messages.map(message => message.content)).toEqual([
    'My selected text',
    'Local response',
  ]);
  await expect(
    runtime.getSession('other-workspace', session.sessionId)
  ).resolves.toBeNull();
  await expect(
    runtime.executeAction('createImage', {
      workspaceId: 'workspace',
      input: 'image',
      stream: true,
    })
  ).rejects.toThrow('unavailable');
  expect(fetch).toHaveBeenCalledTimes(1);
});
