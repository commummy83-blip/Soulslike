import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';

const DEV_URL = 'http://localhost:3000';
const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

function pingServer(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode !== undefined && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(600, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await pingServer(url)) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for Vite dev server at ${url}`);
}

const compileChild = spawn(process.execPath, [path.join(process.cwd(), 'scripts/build-electron.mjs')], {
  stdio: 'inherit',
});
await new Promise((resolve, reject) => {
  compileChild.on('exit', (code) => {
    if (code === 0) resolve();
    else reject(new Error(`electron:compile failed with exit code ${code}`));
  });
});

let viteProc = null;
const alreadyRunning = await pingServer(DEV_URL);
if (!alreadyRunning) {
  viteProc = spawn(npmCmd, ['run', 'dev'], {
    stdio: 'inherit',
    env: process.env,
  });
  await waitForServer(DEV_URL);
}

const electronBin = path.join(
  process.cwd(),
  'node_modules',
  '.bin',
  isWindows ? 'electron.cmd' : 'electron'
);

const electronProc = spawn(electronBin, ['.'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    ASHENVEIL_DEV_URL: DEV_URL,
  },
});

const shutdown = () => {
  if (viteProc && !viteProc.killed) {
    viteProc.kill('SIGTERM');
  }
};

electronProc.on('exit', (code) => {
  shutdown();
  process.exit(code ?? 0);
});

process.on('SIGINT', () => {
  electronProc.kill('SIGINT');
  shutdown();
});

process.on('SIGTERM', () => {
  electronProc.kill('SIGTERM');
  shutdown();
});
