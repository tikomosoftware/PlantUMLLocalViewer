const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');
const relativeDist = path.relative(projectRoot, distDir);

if (relativeDist !== 'dist') {
  throw new Error(`Refusing to clean unexpected path: ${distDir}`);
}

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

console.log(`Cleaned ${distDir}`);
