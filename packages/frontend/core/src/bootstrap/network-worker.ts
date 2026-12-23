// Store workers have no DOM. Only a foreground app window can grant a request.
const channel = new BroadcastChannel('affine-network-permission-v1');
async function authorize(value: string, method: string) {
  const url = new URL(value, location.href);
  if (['blob:', 'data:'].includes(url.protocol)) return;
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new DOMException('Network access denied', 'NotAllowedError');
  const id = crypto.randomUUID();
  const granted = await new Promise<boolean>(resolve => {
    const finish = (allowed: boolean) => {
      clearTimeout(timer);
      channel.removeEventListener('message', receive);
      resolve(allowed);
    };
    const receive = (event: MessageEvent) => {
      if (event.data?.id === id && event.data.type === 'answer')
        finish(event.data.allowed === true);
    };
    const timer = setTimeout(() => finish(false), 60000);
    channel.addEventListener('message', receive);
    channel.postMessage({ type: 'ask', id, origin: url.origin, method });
  });
  if (!granted)
    throw new DOMException('Network access denied', 'NotAllowedError');
}
Object.assign(globalThis, { authorizeWorkspaceConnection: authorize });
const original = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  if (
    new URL(request.url).origin !== location.origin ||
    /\/(graphql|api)(\/|$)/.test(new URL(request.url).pathname)
  )
    await authorize(request.url, request.method);
  return original(request, { redirect: 'error' });
};
export {};
