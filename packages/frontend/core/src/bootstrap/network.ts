// Electron handles these requests in the session, including worker and frame traffic.
const blocked =
  /(^|\.)(local\.invalid|affine\.pro|affine\.run|affine\.fail|affineassets\.com|affine-worker\.toeverything\.workers\.dev|loom\.com|miro\.com|bilibili\.com|spotify\.com|readwise\.io)\.?$/i;

function describe(url: URL) {
  const path = url.pathname;
  if (path.endsWith('/link-preview'))
    return 'Ask your server to fetch a link preview';
  if (path.endsWith('/image-proxy'))
    return 'Ask your server to download an image';
  if (path.endsWith('/models')) return 'List available AI models';
  if (path.endsWith('/chat/completions'))
    return 'Send chat messages to a model';
  if (path.startsWith('/api/auth/')) return 'Sign in or refresh a session';
  if (path.endsWith('/graphql')) return 'Read or update server data';
  if (path.includes('/blobs/')) return 'Transfer a workspace attachment';
  if (path.includes('/socket.io/')) return 'Synchronise your workspace';
  if (url.hostname === 'api.github.com') return 'Load GitHub details';
  return 'Request data from an external service';
}

function ask(url: URL, method: string, signal: AbortSignal): Promise<boolean> {
  return new Promise(resolve => {
    if (signal.aborted || document.hidden || !document.body)
      return resolve(false);
    const dialog = document.createElement('dialog');
    dialog.style.cssText =
      'color-scheme:light dark;color:CanvasText;background:Canvas;border:1px solid #8885;border-radius:18px;padding:24px;max-width:min(360px,85vw);box-shadow:0 12px 60px #0003;font:15px/1.5 system-ui;overflow-wrap:anywhere';
    const heading = document.createElement('strong');
    heading.textContent = 'Allow network access?';
    dialog.setAttribute('aria-label', heading.textContent);
    const reason = document.createElement('p');
    reason.textContent = describe(url);
    const destination = document.createElement('code');
    destination.textContent = method + ' ' + url.origin;
    const actions = document.createElement('div');
    actions.style.cssText =
      'display:flex;justify-content:flex-end;gap:10px;margin-top:24px';
    const finish = (allow = false) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', deny);
      dialog.remove();
      resolve(allow);
    };
    const deny = () => finish();
    const timer = setTimeout(deny, 60000);
    signal.addEventListener('abort', deny, { once: true });
    dialog.oncancel = deny;
    dialog.onclose = deny;
    for (const label of ['Deny', 'Allow']) {
      const button = document.createElement('button');
      button.textContent = label;
      button.style.cssText =
        'border-radius:9px;padding:9px 20px;border:1px solid #8886;cursor:pointer;font:inherit';
      if (label === 'Allow')
        button.style.cssText += ';background:#2064cf;color:white';
      button.onclick = event =>
        finish(event.isTrusted && label === 'Allow' && !signal.aborted);
      actions.append(button);
    }
    dialog.append(heading, reason, destination, actions);
    document.body.append(dialog);
    try {
      dialog.showModal();
    } catch {
      deny();
    }
  });
}

const denied = () =>
  new DOMException('Network access denied', 'NotAllowedError');
let queue = Promise.resolve();
const original = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (
    ['data:', 'blob:'].includes(url.protocol) ||
    (url.origin === location.origin &&
      !/^\/(api|graphql|socket\.io)(\/|$)/.test(url.pathname))
  )
    return original(req, { redirect: 'error' });
  if (!['https:', 'http:'].includes(url.protocol) || blocked.test(url.hostname))
    throw denied();
  const decision = queue.then(() => ask(url, req.method, req.signal));
  queue = decision.then(
    () => {},
    () => {}
  );
  if (!(await decision) || req.signal.aborted) throw denied();
  return original(req, { redirect: 'error' });
};

// Constructors and XHR.open cannot await a dialog.
function checkSync(value: string | URL, purpose: string) {
  const url = new URL(value, location.href);
  if (
    (url.origin === location.origin &&
      !/^\/(api|graphql|socket\.io)(\/|$)/.test(url.pathname)) ||
    ['blob:', 'data:'].includes(url.protocol)
  )
    return;
  if (
    document.hidden ||
    blocked.test(url.hostname) ||
    !['https:', 'http:', 'ws:', 'wss:'].includes(url.protocol) ||
    !window.confirm(
      purpose + '\n' + url.origin + '\nAllow this connection once?'
    )
  )
    throw denied();
}
for (const key of ['WebSocket', 'EventSource'] as const) {
  Object.defineProperty(window, key, {
    value: new Proxy(window[key] as typeof WebSocket, {
      construct(target, args) {
        checkSync(
          args[0],
          key === 'WebSocket'
            ? 'Open a real-time connection'
            : 'Receive live server events'
        );
        return Reflect.construct(target, args);
      },
    }),
    configurable: true,
  });
}
const open = XMLHttpRequest.prototype.open;
XMLHttpRequest.prototype.open = function (
  this: XMLHttpRequest,
  ...args: Parameters<typeof open>
) {
  checkSync(args[1], 'Send ' + args[0] + ' request');
  return Reflect.apply(open, this, args);
} as typeof open;
navigator.sendBeacon = () => false;
export {};

if (typeof BroadcastChannel !== 'undefined') {
  const channel = new BroadcastChannel('affine-network-permission-v1');
  channel.onmessage = ({ data }) => {
    if (data?.type !== 'ask' || !document.hasFocus() || document.hidden) return;
    const url = new URL(data.origin);
    const method = data.method === 'SYNC' ? 'SYNC' : 'Workspace ' + data.method;
    const signal = AbortSignal.timeout(59000);
    const decision = queue.then(
      () =>
        !blocked.test(url.hostname) &&
        ask(new URL('/socket.io/', url), method, signal)
    );
    queue = decision.then(
      allowed => channel.postMessage({ type: 'answer', id: data.id, allowed }),
      () => {}
    );
  };
}
