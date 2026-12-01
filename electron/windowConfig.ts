export const ASHENVEIL_APP_TITLE = 'Ashenveil';

export const DEFAULT_WINDOW_CONFIG = {
  width: 1280,
  height: 720,
  minWidth: 960,
  minHeight: 540,
  backgroundColor: '#090807',
} as const;

export type StartTarget =
  | { mode: 'url'; value: string }
  | { mode: 'file'; value: string };

export function resolveStartTarget(
  devServerUrl: string | undefined,
  distHtmlPath: string
): StartTarget {
  const trimmed = devServerUrl?.trim();
  if (trimmed) {
    try {
      const parsed = new URL(trimmed);
      if (
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      ) {
        return { mode: 'url', value: parsed.toString() };
      }
    } catch {
      // Fall back to packaged file target if devServerUrl is malformed
    }
  }
  return { mode: 'file', value: distHtmlPath };
}

export function isAllowedNavigationUrl(
  targetUrl: string,
  devServerUrl?: string
): boolean {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol === 'file:') {
      return true;
    }
    if (devServerUrl?.trim()) {
      const allowedOrigin = new URL(devServerUrl.trim()).origin;
      return parsed.origin === allowedOrigin;
    }
    return false;
  } catch {
    return false;
  }
}
