import DOMPurify from 'dompurify';
import { unsafeHTML as unsafeLitHtml } from 'lit/directives/unsafe-html.js';

type DOMPurifyOptions = NonNullable<Parameters<typeof DOMPurify.sanitize>[1]>;

type SanitizeOptions = Omit<
  DOMPurifyOptions,
  'IN_PLACE' | 'RETURN_DOM' | 'RETURN_DOM_FRAGMENT' | 'RETURN_TRUSTED_TYPE'
> & {
  IN_PLACE?: false | undefined;
  RETURN_DOM?: false | undefined;
  RETURN_DOM_FRAGMENT?: false | undefined;
  RETURN_TRUSTED_TYPE?: false | undefined;
};

export function sanitizeHTML(html: string, options?: SanitizeOptions): string {
  return DOMPurify.sanitize(html, options);
}

export function unsafeHTML(html: string, options?: SanitizeOptions) {
  return unsafeLitHtml(sanitizeHTML(html, options));
}

export function localPreviewDocument(html: string) {
  const policy =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'; connect-src 'none'; frame-src 'none'; worker-src 'none'";
  return (
    '<!doctype html><meta http-equiv="Content-Security-Policy" content="' +
    policy +
    '"><meta name="referrer" content="no-referrer">' +
    html
  );
}
