import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';

// 入口在 app/index.html，源码在 src/；构建产物经 scripts/sync-dist.mjs
// 同步到仓库根目录（index.html + assets/），供 GitHub Pages 从 main/root 部署。
export default defineConfig({
  root: 'app',
  base: './',
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    assetsDir: 'assets',
    chunkSizeWarningLimit: 600,
  },
  server: { port: 5173 },
});
