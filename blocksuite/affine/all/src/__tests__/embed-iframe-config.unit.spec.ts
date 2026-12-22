import { describe, expect, test } from 'vitest';

import { excalidrawConfig } from '../../../blocks/embed/src/embed-iframe-block/configs/providers/excalidraw.js';
import { genericConfig } from '../../../blocks/embed/src/embed-iframe-block/configs/providers/generic.js';
import { googleDocsConfig } from '../../../blocks/embed/src/embed-iframe-block/configs/providers/google-docs.js';
import { googleDriveConfig } from '../../../blocks/embed/src/embed-iframe-block/configs/providers/google-drive.js';

describe('embed iframe provider config', () => {
  test.each([
    'open.spotify.com',
    'miro.com',
    'player.bilibili.com',
    'www.loom.com',
    'readwise.io',
  ])('rejects retired embed %s', host => {
    expect(
      genericConfig.validateIframeUrl?.('https://' + host + '/embed')
    ).toBe(false);
  });

  test('validates provider-specific iframe URL shapes', () => {
    expect(
      googleDriveConfig.validateIframeUrl?.(
        'https://drive.google.com/file/d/file-id/preview?usp=embed_googleplus'
      )
    ).toBe(true);
    expect(
      googleDriveConfig.validateIframeUrl?.(
        'https://drive.google.com/drive/folders/folder-id?usp=sharing'
      )
    ).toBe(false);

    expect(
      googleDocsConfig.validateIframeUrl?.(
        'https://docs.google.com/document/d/doc-id/edit?usp=sharing'
      )
    ).toBe(true);
    expect(
      excalidrawConfig.validateIframeUrl?.('https://excalidraw.com/#room-id')
    ).toBe(true);
  });

  test('generic iframe validation excludes affine and non-https URLs', () => {
    expect(genericConfig.validateIframeUrl?.('https://example.com/embed')).toBe(
      true
    );
    expect(genericConfig.validateIframeUrl?.('http://example.com/embed')).toBe(
      false
    );
    expect(
      genericConfig.validateIframeUrl?.('https://app.affine.pro/embed')
    ).toBe(false);
    expect(genericConfig.validateIframeUrl?.('https://127.0.0.1/embed')).toBe(
      false
    );
    expect(genericConfig.validateIframeUrl?.('https://localhost/embed')).toBe(
      false
    );
  });
});
