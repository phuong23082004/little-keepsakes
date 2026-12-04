import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const apiProc = spawn(process.execPath, ['server/index.mjs'], {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env },
});

const viteProc = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--port', '5173'],
  {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env },
  }
);

function shutdown(code = 0) {
  if (!apiProc.killed) apiProc.kill();
  if (!viteProc.killed) viteProc.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

apiProc.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

viteProc.on('exit', (code) => {
  shutdown(code ?? 0);
});
