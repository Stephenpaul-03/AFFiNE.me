import { BrowserWindow, dialog, type Session } from 'electron';

const protectedSessions = new WeakSet<Session>();
let queue = Promise.resolve();
let waiting = 0;

function purpose(url: URL, resource: string) {
  const path = url.pathname;
  if (path.endsWith('/link-preview'))
    return 'Ask your server to fetch a link preview';
  if (path.endsWith('/image-proxy'))
    return 'Ask your server to download an image';
  if (resource === 'webSocket' || path.includes('/socket.io/'))
    return 'Open a real-time connection for sync';
  if (path.endsWith('/chat/completions'))
    return 'Send chat messages to a model';
  if (path.endsWith('/models')) return 'List available AI models';
  if (path.startsWith('/api/auth/')) return 'Sign in or refresh a session';
  if (path.endsWith('/graphql')) return 'Read or update server data';
  if (path.includes('/blobs/')) return 'Transfer a workspace attachment';
  if (resource === 'subFrame') return 'Open an embedded page';
  if (resource === 'image') return 'Load an external image';
  if (resource === 'media') return 'Stream external media';
  if (resource === 'font') return 'Download a font';
  if (resource === 'script') return 'Load external JavaScript';
  return 'Send a network request (' + resource + ')';
}

function isDesktopDevRequest(url: URL, method: string) {
  if (
    process.env.NODE_ENV !== 'development' ||
    process.env.DEV_SERVER_URL !== 'http://localhost:8080' ||
    url.username ||
    url.password ||
    !['GET', 'HEAD'].includes(method)
  ) {
    return false;
  }
  if (url.origin === 'ws://localhost:8080') return url.pathname === '/ws';
  return (
    url.origin === 'http://localhost:8080' &&
    !/^\/(api|graphql|socket\.io)(?:\/|$)/i.test(url.pathname)
  );
}

export function guardSession(target: Session) {
  if (protectedSessions.has(target)) return;
  protectedSessions.add(target);
  target.webRequest.onBeforeRequest((details, callback) => {
    let url: URL;
    try {
      url = new URL(details.url);
    } catch {
      callback({ cancel: true });
      return;
    }
    if (
      [
        'assets:',
        'file:',
        'data:',
        'blob:',
        'about:',
        'devtools:',
        'chrome-extension:',
      ].includes(url.protocol)
    ) {
      callback({});
      return;
    }
    if (isDesktopDevRequest(url, details.method)) {
      callback({});
      return;
    }
    if (
      !['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      waiting >= 16 ||
      /(^|\.)(local\.invalid|affine\.pro|affine\.run|affine\.fail|affineassets\.com|affine-worker\.toeverything\.workers\.dev|loom\.com|miro\.com|bilibili\.com|spotify\.com|readwise\.io)\.?$/i.test(
        url.hostname
      )
    ) {
      callback({ cancel: true });
      return;
    }
    const expires = Date.now() + 60000;
    waiting++;
    queue = queue
      .then(async () => {
        let allowed = false;
        try {
          const owner = BrowserWindow.getFocusedWindow();
          if (!owner || owner.isDestroyed() || Date.now() >= expires) return;
          const controller = new AbortController();
          const timeout = setTimeout(
            () => controller.abort(),
            expires - Date.now()
          );
          try {
            const result = await dialog.showMessageBox(owner, {
              type: 'question',
              title: 'Network access',
              message: purpose(url, details.resourceType),
              detail:
                details.method +
                ' ' +
                url.origin +
                '\n\nAllow this request once?',
              buttons: ['Deny', 'Allow'],
              defaultId: 0,
              cancelId: 0,
              signal: controller.signal,
            });
            allowed =
              result.response === 1 &&
              Date.now() < expires &&
              !owner.isDestroyed();
          } finally {
            clearTimeout(timeout);
          }
        } finally {
          waiting--;
          callback({ cancel: !allowed });
        }
      })
      .catch(() => {});
  });
}
