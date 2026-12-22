import { describe, expect, test } from 'vitest';

import {
  checkForUpdates,
  downloadUpdate,
  getConfig,
  registerUpdater,
  setConfig,
} from '../../src/main/updater/electron-updater';

describe('personal fork update service', () => {
  test('does not permit old settings to enable upstream updates', async () => {
    setConfig({ autoCheckUpdate: true, autoDownloadUpdate: true });
    expect(getConfig()).toEqual({
      autoCheckUpdate: false,
      autoDownloadUpdate: false,
    });
    await registerUpdater();
    await expect(checkForUpdates()).resolves.toBeNull();
    await expect(downloadUpdate()).resolves.toBeUndefined();
  });
});
