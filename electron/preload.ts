import { contextBridge, ipcRenderer } from 'electron';

export interface DesktopAppInfo {
  isDesktop: true;
  version: string;
  platform: NodeJS.Platform;
  arch: string;
}

const desktopBridge = {
  isDesktop: true as const,
  platform: process.platform,
  getAppInfo: (): Promise<DesktopAppInfo> => ipcRenderer.invoke('desktop:get-app-info'),
  toggleFullscreen: (): Promise<boolean> => ipcRenderer.invoke('desktop:toggle-fullscreen'),
  quitGame: (): Promise<void> => ipcRenderer.invoke('desktop:quit-game'),
};

contextBridge.exposeInMainWorld('ashenveilDesktop', desktopBridge);
