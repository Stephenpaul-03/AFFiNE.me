export type UpdaterConfig = {
  autoCheckUpdate: boolean;
  autoDownloadUpdate: boolean;
};

export const getConfig = (): UpdaterConfig => ({
  autoCheckUpdate: false,
  autoDownloadUpdate: false,
});
export const setConfig = (_newConfig: Partial<UpdaterConfig> = {}): void => {};
export const checkForUpdates = async (): Promise<null | {
  updateInfo: { version: string };
}> => null;
export const downloadUpdate = async () => {};
export const quitAndInstall = async () => {};
export const registerUpdater = async () => {};
