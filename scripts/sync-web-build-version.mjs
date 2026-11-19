/**
 * Keep web build metadata consistent with frontend/package.json.
 * --source: runs automatically before every frontend build.
 * --dist: runs after a fresh build, before Android preparation, and asserts
 *         frontend/package.json matches android/config.release.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2];
if (mode !== '--source' && mode !== '--dist') {
  throw new Error('Usage: node scripts/sync-web-build-version.mjs --source|--dist');
}
const read = (relative) => {
  const fullPath = path.join(repo, relative);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, ''));
};
const write = (relative, data) => {
  const fullPath = path.join(repo, relative);
  fs.writeFileSync(fullPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
};

const frontend = read('frontend/package.json');
const version = frontend.version;
if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.+-]+)?$/.test(version)) {
  throw new Error('frontend/package.json has an invalid version');
}

if (mode === '--source') {
  // Vite copies frontend/public/app-build.json to frontend/dist/app-build.json.
  // Preserve logo/icons and all other metadata; update only version.
  const source = 'frontend/public/app-build.json';
  if (fs.existsSync(path.join(repo, source))) {
    const data = read(source);
    if (data.version !== version) {
      data.version = version;
      write(source, data);
    }
    console.log(`Frontend source metadata version: ${version}`);
  } else {
    console.log('No static frontend/public/app-build.json; generated build metadata will be checked after build.');
  }
} else {
  const config = read('android/config.release.json');
  if (config.versionName !== version) {
    throw new Error(`Frontend ${version} != Android ${config.versionName}. Update release versions before building the APK.`);
  }
  if (!Number.isInteger(Number(config.versionCode)) || Number(config.versionCode) <= 0) {
    throw new Error('Android versionCode must be a positive integer');
  }
  const compiled = 'frontend/dist/app-build.json';
  if (!fs.existsSync(path.join(repo, compiled))) {
    throw new Error('Missing frontend/dist/app-build.json. The frontend build must run first.');
  }
  const data = read(compiled);
  if (data.version !== version) {
    data.version = version;
    write(compiled, data);
  }
  if (read(compiled).version !== config.versionName) {
    throw new Error('Frontend build metadata still differs from Android release');
  }
  console.log(`Android release web version: ${version}; versionCode: ${config.versionCode}`);
}
