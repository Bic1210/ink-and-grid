import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const sourceDist = path.resolve(rootDir, '..', 'dist');
const targetClient = path.resolve(rootDir, 'dist', 'client');
const sourceServer = path.resolve(rootDir, 'src', 'server', 'index.mjs');
const targetServerDir = path.resolve(rootDir, 'dist', 'server');

fs.rmSync(targetClient, { recursive: true, force: true });
fs.mkdirSync(targetClient, { recursive: true });
fs.cpSync(sourceDist, targetClient, { recursive: true });

fs.mkdirSync(targetServerDir, { recursive: true });
fs.copyFileSync(sourceServer, path.join(targetServerDir, 'index.mjs'));

console.log(`Built Devvit client (${targetClient}) and server (${targetServerDir})`);
