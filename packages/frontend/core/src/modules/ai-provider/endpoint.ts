export const modelEndpoints = {
  ollama: 'http://localhost:11434/v1',
  'lm-studio': 'http://localhost:1234/v1',
  custom: '',
};

export type LocalAIProvider = keyof typeof modelEndpoints;

export type ModelConnection = {
  endpoint: string;
  model: string;
};

export type ModelMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export function normalizeModelEndpoint(endpoint: string, apiKey: string) {
  const url = new URL(endpoint.trim());
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'Enter an HTTP or HTTPS model API address without credentials.'
    );
  }
  if (
    apiKey &&
    url.protocol !== 'https:' &&
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  ) {
    throw new Error('Use HTTPS to send an API key to another device.');
  }
  return url.href.replace(/\/+$/, '');
}

async function request(
  endpoint: string,
  route: string,
  apiKey: string,
  signal: AbortSignal,
  body?: unknown
) {
  const base = normalizeModelEndpoint(endpoint, apiKey);
  const response = await fetch(`${base}/${route}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
    credentials: 'omit',
    redirect: 'error',
  });
  if (!response.ok) {
    throw new Error(`The model server returned HTTP ${response.status}.`);
  }
  return response;
}

export async function listLocalModels(
  endpoint: string,
  apiKey: string,
  signal = AbortSignal.timeout(15_000)
): Promise<string[]> {
  const result: unknown = await (
    await request(endpoint, 'models', apiKey, signal)
  ).json();
  if (
    !result ||
    typeof result !== 'object' ||
    !('data' in result) ||
    !Array.isArray(result.data)
  ) {
    throw new Error(
      'The server did not return an OpenAI-compatible model list.'
    );
  }
  return [
    ...new Set(
      result.data.flatMap(model =>
        model && typeof model.id === 'string' && model.id ? [model.id] : []
      )
    ),
  ].sort((a, b) => a.localeCompare(b));
}

type Completion = {
  choices?: { delta?: { content?: string }; message?: { content?: string } }[];
  error?: unknown;
};

function completionChunk(payload: Completion) {
  if (payload.error)
    throw new Error('The model server reported a generation error.');
  const text =
    payload.choices?.[0]?.delta?.content ??
    payload.choices?.[0]?.message?.content;
  return typeof text === 'string' ? text : '';
}

export async function* localCompletion(
  connection: ModelConnection,
  apiKey: string,
  messages: ModelMessage[],
  signal?: AbortSignal
) {
  const timeout = AbortSignal.timeout(180_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const response = await request(
    connection.endpoint,
    'chat/completions',
    apiKey,
    requestSignal,
    {
      model: connection.model,
      messages,
      stream: true,
    }
  );
  if (!response.headers.get('Content-Type')?.includes('text/event-stream')) {
    const text = completionChunk(await response.json());
    if (!text)
      throw new Error('The model server returned an empty completion.');
    yield text;
    return;
  }
  const reader = response.body
    ?.pipeThrough(new TextDecoderStream())
    .getReader();
  if (!reader) throw new Error('The model server returned an empty stream.');
  let buffer = '';
  let receivedText = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += value ?? '';
      const lines = buffer.split(/\r?\n/);
      buffer = done ? '' : (lines.pop() ?? '');
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') {
          if (!receivedText) throw new Error('The model returned no text.');
          return;
        }
        if (!payload) continue;
        const text = completionChunk(JSON.parse(payload));
        if (text) {
          receivedText = true;
          yield text;
        }
      }
      if (done) break;
    }
    if (!receivedText) throw new Error('The model returned no text.');
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
