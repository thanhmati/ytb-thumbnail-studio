import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import fs from 'node:fs';

const root = process.cwd();

async function buildExtension() {
  console.log('1/3 Building extension UI pages (editor.html, popup.html)...');
  await build({
    configFile: false,
    root,
    base: './',
    plugins: [react(), tailwindcss()],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'esnext',
      rollupOptions: {
        input: {
          editor: path.resolve(root, 'editor.html'),
          popup: path.resolve(root, 'popup.html'),
        },
      },
    },
  });

  console.log('2/3 Building content script (IIFE)...');
  await build({
    configFile: false,
    root,
    publicDir: false,
    build: {
      outDir: 'dist/content',
      emptyOutDir: false,
      target: 'esnext',
      lib: {
        entry: path.resolve(root, 'src/content/studio-content.ts'),
        name: 'YtbThumbStudioContent',
        formats: ['iife'],
        fileName: () => 'studio-content.js',
      },
      rollupOptions: {
        output: {
          extend: true,
        },
      },
    },
  });

  console.log('3/3 Building service worker (ESM)...');
  await build({
    configFile: false,
    root,
    publicDir: false,
    build: {
      outDir: 'dist/background',
      emptyOutDir: false,
      target: 'esnext',
      lib: {
        entry: path.resolve(root, 'src/background/service-worker.ts'),
        formats: ['es'],
        fileName: () => 'service-worker.js',
      },
    },
  });

  // Verify critical output files
  const requiredFiles = [
    'dist/manifest.json',
    'dist/_locales/en/messages.json',
    'dist/_locales/vi/messages.json',
    'dist/editor.html',
    'dist/popup.html',
    'dist/background/service-worker.js',
    'dist/content/studio-content.js',
    'dist/icons/icon-16.png',
    'dist/icons/icon-48.png',
    'dist/icons/icon-128.png',
  ];

  for (const rel of requiredFiles) {
    const abs = path.resolve(root, rel);
    if (!fs.existsSync(abs)) {
      throw new Error(`Missing required build artifact: ${rel}`);
    }
  }

  console.log('Build succeeded! Load unpacked folder: dist/');
}

buildExtension().catch((err) => {
  console.error(err);
  process.exit(1);
});
