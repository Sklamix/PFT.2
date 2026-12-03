#!/usr/bin/env node
'use strict';

/**
 * Builds the static mobile Web UI bundle and copies it into the Capacitor
 * Android project (`terminal-app/www`), so the APK can serve the UI from its
 * assets while keeping `/api/*` requests on the production origin.
 *
 * The mobile UI is exported as a fully static site (`output: 'export'`) using a
 * dedicated Next.js config (`next.config.apk.ts`) that is swapped in for the
 * duration of the build. The main `next.config.mjs` (which serves the web site)
 * is left untouched.
 *
 * With `output: 'export'`, Next.js tries to prerender EVERY route, including
 * `app/api/**\/route.ts`, which then fails because API handlers use
 * `cookies()`, auth, and dynamic params. The API must NOT be part of the static
 * export: at runtime the WebView sends `/api/*` to the production origin. To
 * satisfy the build WITHOUT permanently modifying backend route source, this
 * script temporarily moves `app/api` to `<root>/api-stashed-for-apk-build`
 * for the duration of `next build`, then restores it in `finally`.
 *
 * Usage: node scripts/build-apk-web.cjs
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Resolve the repo root from this script's location (scripts/), so the script
// works no matter what the current working directory is (e.g. when invoked from
// terminal-app/).
const ROOT = path.join(__dirname, '..');

const MAIN_CONFIG = path.join(ROOT, 'next.config.mjs');
const APK_CONFIG = path.join(ROOT, 'next.config.apk.ts');
const TEMP_CONFIG = path.join(ROOT, 'next.config.ts');
const BACKUP_CONFIG = path.join(ROOT, 'next.config.main.mjs');

// `next build` with `output: 'export'` writes the shell into <root>/<distDir>
// (`.next-apk`) because a custom distDir is the export destination.
const EXPORT_OUT = path.join(ROOT, '.next-apk');
const WWW_DIR = path.join(ROOT, 'terminal-app', 'www');
const APK_VERSION = '2.0.0';

const API_DIR = path.join(ROOT, 'app', 'api');
const API_STASH = path.join(ROOT, 'api-stashed-for-apk-build');

// Only the mobile app (`/m`) is exported. Keep root layout/manifest/not-found;
// stash every other `app/*` entry so `output: 'export'` doesn't collect them.
const APP_DIR = path.join(ROOT, 'app');
const APP_STASH = path.join(ROOT, 'app-stashed-for-apk-build');
const KEEP_APP_ENTRIES = new Set(['m', 'layout.tsx', 'not-found.tsx', 'globals.css', 'manifest.ts']);

function main() {
  let apiStashed = false;
  let appStashed = false;
  // Every mutation happens inside try/finally so a failure at ANY step still
  // restores next.config, app/api, app/* and tsconfig to their original state.
  try {
    // Swap configs: disable the main site config, install the APK config so that
    // `next build` picks it up (Next.js auto-discovers `next.config.ts`).
    fs.renameSync(MAIN_CONFIG, BACKUP_CONFIG);
    fs.copyFileSync(APK_CONFIG, TEMP_CONFIG);

    // Stash `app/api` outside `app/` so it isn't collected for static export.
    apiStashed = stashApiDir();
    // Stash non-mobile app entries so only `/m` is exported.
    appStashed = stashNonMobileApp();
    patchTsconfigForApiStash();

    console.log('[build-apk-web] Building mobile UI with APK config...');
    execSync('npx next build --webpack', { stdio: 'inherit', cwd: ROOT });
  } finally {
    // Always restore originals, even if the build fails.
    restoreTsconfig();
    restoreNonMobileApp(appStashed);
    restoreApiDir(apiStashed);
    if (fs.existsSync(BACKUP_CONFIG)) {
      fs.renameSync(BACKUP_CONFIG, MAIN_CONFIG);
    }
    if (fs.existsSync(TEMP_CONFIG)) {
      fs.unlinkSync(TEMP_CONFIG);
    }
  }

  if (!fs.existsSync(EXPORT_OUT)) {
    throw new Error(`Expected export output at ${EXPORT_OUT} but it does not exist`);
  }

  // Wipe any previous www output and copy the fresh static bundle into the
  // Capacitor Android project so it gets bundled into the APK assets.
  fs.rmSync(WWW_DIR, { recursive: true, force: true });
  fs.mkdirSync(WWW_DIR, { recursive: true });
  copyRecursive(EXPORT_OUT, WWW_DIR);

  // `public/downloads/pft-terminal.apk` exists so the website can serve the
  // updater. It must never be copied into the app bundle: doing so embeds the
  // previous APK inside the new one and roughly doubles the download size.
  for (const name of ['pft-terminal.apk', 'pft-terminal-update.apk']) {
    fs.rmSync(path.join(WWW_DIR, 'downloads', name), { force: true });
  }

  // Generate the asset manifest used by AssetInterceptor to resolve URLs to
  // bundled files (the manifest itself is also bundled).
  const manifest = buildAssetManifest(WWW_DIR);
  fs.writeFileSync(
    path.join(WWW_DIR, 'asset-manifest.json'),
    JSON.stringify(manifest, null, 2),
  );

  console.log(`[build-apk-web] Mobile UI built into ${WWW_DIR}`);
  console.log(`[build-apk-web] ${Object.keys(manifest).length} assets in manifest`);
}

// `tsconfig.json` while `app/api` is stashed, `scripts/**/*.test.ts` files that
// import API routes would fail type checking. Temporarily exclude `scripts`;
// `npx tsc --noEmit` is run separately on the restored repo afterward.
const TSCONFIG_PATH = path.join(ROOT, 'tsconfig.json');
let TSCONFIG_BACKUP = null;

function patchTsconfigForApiStash() {
  if (!fs.existsSync(TSCONFIG_PATH)) return;
  TSCONFIG_BACKUP = fs.readFileSync(TSCONFIG_PATH, 'utf8');
  try {
    const cfg = JSON.parse(TSCONFIG_BACKUP);
    const exclude = new Set(Array.isArray(cfg.exclude) ? cfg.exclude : []);
    exclude.add('node_modules');
    exclude.add('api-stashed-for-apk-build');
    exclude.add('scripts');
    cfg.exclude = [...exclude];
    fs.writeFileSync(TSCONFIG_PATH, JSON.stringify(cfg, null, 2));
  } catch (err) {
    console.error('[build-apk-web] patching tsconfig failed:', err);
    // leave original in place on parse failure
    fs.writeFileSync(TSCONFIG_PATH, TSCONFIG_BACKUP);
  }
}

function restoreTsconfig() {
  if (TSCONFIG_BACKUP !== null) {
    try {
      fs.writeFileSync(TSCONFIG_PATH, TSCONFIG_BACKUP);
    } catch (err) {
      console.error('[build-apk-web] restoring tsconfig failed:', err);
    }
    TSCONFIG_BACKUP = null;
  }
}

// Move `app/api` to `<root>/api-stashed-for-apk-build`. Returns true if stashed.
function stashApiDir() {
  if (!fs.existsSync(API_DIR)) return false;
  if (fs.existsSync(API_STASH)) {
    fs.rmSync(API_STASH, { recursive: true, force: true });
  }
  fs.renameSync(API_DIR, API_STASH);
  return true;
}

/** Best-effort restore on failure: restore whatever is sitting in APP_STASH. */
function restoreNonMobileAppFromStash() {
  if (!fs.existsSync(APP_STASH)) return;
  let names = [];
  try { names = fs.readdirSync(APP_STASH); } catch { return; }
  restoreNonMobileApp(names.map((name) => ({ name })));
}

/** Stash non-mobile `app/*` entries. Returns list of {name, stashedAt}. */
function stashNonMobileApp() {
  if (!fs.existsSync(APP_DIR)) return [];
  if (fs.existsSync(APP_STASH)) fs.rmSync(APP_STASH, { recursive: true, force: true });
  fs.mkdirSync(APP_STASH, { recursive: true });
  const stashed = [];
  for (const entry of fs.readdirSync(APP_DIR, { withFileTypes: true })) {
    if (entry.name === 'api') continue; // handled separately
    if (KEEP_APP_ENTRIES.has(entry.name)) continue;
    const src = path.join(APP_DIR, entry.name);
    const dest = path.join(APP_STASH, entry.name);
    fs.renameSync(src, dest);
    stashed.push({ name: entry.name });
  }
  return stashed;
}

function restoreNonMobileApp(stashed) {
  if (!Array.isArray(stashed)) return;
  for (const item of stashed) {
    try {
      const src = path.join(APP_STASH, item.name);
      const dest = path.join(APP_DIR, item.name);
      if (fs.existsSync(src) && !fs.existsSync(dest)) fs.renameSync(src, dest);
    } catch (err) {
      console.error(`[build-apk-web] restoring app/${item.name} failed:`, err);
    }
  }
  try {
    if (fs.existsSync(APP_STASH)) fs.rmSync(APP_STASH, { recursive: true, force: true });
  } catch { /* ignore */ }
}

// Restore a previously stashed `app/api`.
function restoreApiDir(apiStashed) {
  if (!apiStashed) return;
  try {
    if (fs.existsSync(API_STASH)) {
      fs.mkdirSync(path.dirname(API_DIR), { recursive: true });
      fs.renameSync(API_STASH, API_DIR);
    }
  } catch (err) {
    console.error('[build-apk-web] restoring app/api failed:', err);
  }
}

/**
 * Recursively copy `src` directory into `dest`.
 */
function copyRecursive(src, dest) {
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(d, { recursive: true });
      copyRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

/**
 * Build the asset manifest: URL path -> { file, version, mime }.
 * The key is the path relative to `www` (as it will appear in a URL), the
 * value names the file on disk plus a version and MIME type.
 */
function buildAssetManifest(root) {
  const manifest = {};
  const version = APK_VERSION;

  function mimeFor(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const map = {
      '.html': 'text/html',
      '.htm': 'text/html',
      '.js': 'application/javascript',
      '.mjs': 'application/javascript',
      '.css': 'text/css',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.ico': 'image/x-icon',
      '.woff': 'font/woff',
      '.woff2': 'font/woff2',
      '.ttf': 'font/ttf',
      '.eot': 'application/vnd.ms-fontobject',
      '.mp4': 'video/mp4',
      '.webp': 'image/webp',
    };
    return map[ext] || 'application/octet-stream';
  }

  function walk(dir, prefix) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else {
        manifest[rel] = {
          file: entry.name,
          version: version,
          mime: mimeFor(entry.name),
        };
      }
    }
  }

  walk(root, '');
  return manifest;
}

Promise.resolve()
  .then(main)
  .catch((err) => {
    console.error('[build-apk-web] FAILED:', err);
    // Best-effort restore on failure.
    try {
      restoreTsconfig();
      restoreNonMobileAppFromStash();
      restoreApiDir(true);
      if (fs.existsSync(BACKUP_CONFIG)) fs.renameSync(BACKUP_CONFIG, MAIN_CONFIG);
      if (fs.existsSync(TEMP_CONFIG)) fs.unlinkSync(TEMP_CONFIG);
    } catch (restoreErr) {
      console.error('[build-apk-web] restore failed:', restoreErr);
    }
    process.exit(1);
  });
