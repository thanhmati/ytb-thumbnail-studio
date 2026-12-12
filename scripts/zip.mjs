import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.resolve(root, 'dist');
const manifestPath = path.resolve(distDir, 'manifest.json');
const releaseDir = path.resolve(root, 'release');

if (!fs.existsSync(manifestPath)) {
  throw new Error('dist/manifest.json not found. Run `pnpm build` first.');
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const version = manifest.version || '1.0.0';
const versionedZipName = `thumbnail-studio-for-youtube-v${version}.zip`;
const latestZipName = 'thumbnail-studio-for-youtube-latest.zip';
const versionedZipPath = path.join(releaseDir, versionedZipName);
const latestZipPath = path.join(releaseDir, latestZipName);

fs.mkdirSync(releaseDir, { recursive: true });
for (const p of [versionedZipPath, latestZipPath]) {
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

// Package only production extension files from dist/ (no dev files, no .map, no .DS_Store)
execFileSync(
  'zip',
  ['-r', '-q', versionedZipPath, '.', '-x', '*.DS_Store', '-x', '__MACOSX/*', '-x', '*.map'],
  { cwd: distDir, stdio: 'inherit' },
);

fs.copyFileSync(versionedZipPath, latestZipPath);

const stat = fs.statSync(versionedZipPath);
const kb = (stat.size / 1024).toFixed(1);
const mb = (stat.size / (1024 * 1024)).toFixed(2);
console.log(`Created release packages:`);
console.log(`  - ${versionedZipPath} (${kb} KB / ${mb} MB)`);
console.log(`  - ${latestZipPath} (stable latest download link)`);
