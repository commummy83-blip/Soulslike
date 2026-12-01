import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { generateAshenveilIcon } from './generate-icon.mjs';

const root = process.cwd();
const outDir = path.join(root, 'dist-electron');
const iconPath = path.join(root, 'build/icon.png');

fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(iconPath)) {
  generateAshenveilIcon(iconPath);
}

await Promise.all([
  esbuild.build({
    entryPoints: [path.join(root, 'electron/main.ts')],
    outfile: path.join(outDir, 'main.cjs'),
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    external: ['electron'],
    sourcemap: true,
  }),
  esbuild.build({
    entryPoints: [path.join(root, 'electron/preload.ts')],
    outfile: path.join(outDir, 'preload.cjs'),
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    external: ['electron'],
    sourcemap: true,
  }),
]);

console.log('Compiled Electron main and preload bundles into dist-electron/');
