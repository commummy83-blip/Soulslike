import { app, BrowserWindow, ipcMain, Menu } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  ASHENVEIL_APP_TITLE,
  DEFAULT_WINDOW_CONFIG,
  isAllowedNavigationUrl,
  resolveStartTarget,
} from './windowConfig';

const isSmokeTest = process.argv.includes('--smoke-test');
if (process.env.ASHENVEIL_DISABLE_SANDBOX === '1' || isSmokeTest) {
  app.commandLine.appendSwitch('no-sandbox');
  app.commandLine.appendSwitch('disable-dev-shm-usage');
}
if (isSmokeTest) {
  app.commandLine.appendSwitch('use-gl', 'angle');
  app.commandLine.appendSwitch('use-angle', 'swiftshader');
  app.commandLine.appendSwitch('enable-webgl');
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
}

let mainWindow: BrowserWindow | null = null;

function resolveIconPath(): string | undefined {
  const candidates = [
    path.join(__dirname, '../build/icon.png'),
    path.join(process.resourcesPath ?? '', 'icon.png'),
  ];
  return candidates.find((p) => p && fs.existsSync(p));
}

function createMainWindow(): BrowserWindow {
  const devServerUrl = process.env.ASHENVEIL_DEV_URL || process.env.VITE_DEV_SERVER_URL;
  const preloadPath = path.join(__dirname, 'preload.cjs');
  const distHtmlPath = path.join(__dirname, '../dist/index.html');
  const iconPath = resolveIconPath();

  const win = new BrowserWindow({
    width: DEFAULT_WINDOW_CONFIG.width,
    height: DEFAULT_WINDOW_CONFIG.height,
    minWidth: DEFAULT_WINDOW_CONFIG.minWidth,
    minHeight: DEFAULT_WINDOW_CONFIG.minHeight,
    backgroundColor: DEFAULT_WINDOW_CONFIG.backgroundColor,
    title: ASHENVEIL_APP_TITLE,
    icon: iconPath,
    show: !isSmokeTest ? false : false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  win.once('ready-to-show', () => {
    if (!isSmokeTest) {
      win.show();
    }
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedNavigationUrl(targetUrl, devServerUrl)) {
      event.preventDefault();
    }
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  const target = resolveStartTarget(devServerUrl, distHtmlPath);
  if (target.mode === 'url') {
    void win.loadURL(target.value);
  } else {
    void win.loadFile(target.value);
  }

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  return win;
}

const gotSingleInstanceLock = isSmokeTest ? true : app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);

    ipcMain.handle('desktop:get-app-info', () => ({
      isDesktop: true as const,
      version: app.getVersion(),
      platform: process.platform,
      arch: process.arch,
    }));

    ipcMain.handle('desktop:toggle-fullscreen', () => {
      if (!mainWindow) return false;
      const next = !mainWindow.isFullScreen();
      mainWindow.setFullScreen(next);
      return next;
    });

    ipcMain.handle('desktop:quit-game', () => {
      app.quit();
    });

    mainWindow = createMainWindow();

    if (isSmokeTest) {
      mainWindow.webContents.once('did-finish-load', async () => {
        try {
          await mainWindow?.webContents.executeJavaScript(`
            new Promise((resolve, reject) => {
              const deadline = Date.now() + 12000;
              const check = () => {
                const canvas = document.querySelector('[data-testid="game-canvas"] canvas');
                const bridge = window.ashenveilDesktop;
                if (canvas && bridge && bridge.isDesktop === true) {
                  resolve({ ok: true, title: document.title, width: canvas.width, height: canvas.height });
                } else if (Date.now() > deadline) {
                  reject(new Error('Timed out waiting for Ashenveil desktop canvas/bridge'));
                } else {
                  setTimeout(check, 100);
                }
              };
              check();
            })
          `);
          console.log('ELECTRON_SMOKE_OK');
          app.exit(0);
        } catch (err) {
          console.error('ELECTRON_SMOKE_FAIL', err);
          app.exit(1);
        }
      });
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
