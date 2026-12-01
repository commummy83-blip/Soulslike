export interface AshenveilDesktopBridge {
  isDesktop: true;
  platform: string;
  getAppInfo: () => Promise<{
    isDesktop: true;
    version: string;
    platform: string;
    arch: string;
  }>;
  toggleFullscreen: () => Promise<boolean>;
  quitGame: () => Promise<void>;
}

declare global {
  interface Window {
    ashenveilDesktop?: AshenveilDesktopBridge;
  }
}

export {};
