import { localPreviewDocument } from '@blocksuite/affine/shared/utils';
export function linkIframe(iframe: HTMLIFrameElement, html: string) {
  iframe.removeAttribute('src');
  iframe.setAttribute('sandbox', 'allow-scripts');
  iframe.referrerPolicy = 'no-referrer';
  iframe.title = 'Local HTML preview';
  iframe.srcdoc = localPreviewDocument(html);
}
