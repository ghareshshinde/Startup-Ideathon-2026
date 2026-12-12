import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

// Saarthi family pages: plain HTML on the shared saarthi-ui kit, built as extra Vite pages.
const saarthiPages = Object.fromEntries(
  ['saarthi/index.html', ...fs.readdirSync(path.resolve(__dirname, 'saarthi/app')).filter((f) => f.endsWith('.html')).map((f) => `saarthi/app/${f}`)]
    .map((f) => [f.replace(/\.html$/, '').replace(/\//g, '-'), path.resolve(__dirname, f)]),
);

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // The icon sprite is referenced by <use href>, which Vite does not bundle. Copy it.
      {
        name: 'copy-saarthi-icons',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const out = path.resolve(__dirname, 'dist/saarthi/saarthi-ui');
          fs.mkdirSync(out, {recursive: true});
          fs.copyFileSync(path.resolve(__dirname, 'saarthi/saarthi-ui/icons.svg'), path.join(out, 'icons.svg'));
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {main: path.resolve(__dirname, 'index.html'), ...saarthiPages},
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
