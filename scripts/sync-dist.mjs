// 把 dist/ 构建产物同步到仓库根目录：index.html + assets/
// GitHub Pages 从 main/root 部署，data.json / editorial.json 保持同源。
// 只清理根目录 assets/ 里的旧构建文件，不触碰其他文件。
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html 不存在，先运行 vite build');
  process.exit(1);
}
cpSync(join(dist, 'index.html'), join(root, 'index.html'));
const assetsOut = join(root, 'assets');
if (existsSync(assetsOut)) {
  for (const f of readdirSync(assetsOut)) rmSync(join(assetsOut, f), { recursive: true, force: true });
} else mkdirSync(assetsOut, { recursive: true });
cpSync(join(dist, 'assets'), assetsOut, { recursive: true });
console.log('已同步构建产物到根目录：index.html + assets/（' + readdirSync(assetsOut).join(', ') + '）');
