/**
 * 1.25.2: every version string must match app.manifest, and
 * default/app.conf [install] build must be the number derived from it
 * (major*10000 + minor*100 + patch). Splunk Web uses the build number to
 * cache-bust appserver/static, and it had stayed at 1 for every release;
 * package-lock.json had also been left at 1.16.0. scripts/check_version.py
 * enforces the same rule at packaging time.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '../..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

function confValue(text, stanza, key) {
  let current = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const header = /^\[(.+)\]$/.exec(line);
    if (header) current = header[1];
    else if (current === stanza) {
      const kv = new RegExp(`^${key}\\s*=\\s*(.*)$`).exec(line);
      if (kv) return kv[1];
    }
  }
  return undefined;
}

const version = JSON.parse(read('app.manifest')).info.id.version;
const appConf = read('default/app.conf');
const lock = JSON.parse(read('package-lock.json'));

describe('version consistency', () => {
  test('app.manifest version is MAJOR.MINOR.PATCH', () => {
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test.each([
    ['default/app.conf [launcher] version', () => confValue(appConf, 'launcher', 'version')],
    ['default/app.conf [id] version', () => confValue(appConf, 'id', 'version')],
    ['package.json version', () => JSON.parse(read('package.json')).version],
    ['package-lock.json version', () => lock.version],
    ['package-lock.json root package version', () => lock.packages[''].version],
    ...['RelationshipExplorer', 'HealthPage', 'HelpPage'].map((page) => [
      `APP_VERSION in pages/${page}/App.jsx`,
      () => (/const APP_VERSION = '([^']+)'/.exec(read(`src/main/webapp/pages/${page}/App.jsx`)) || [])[1],
    ]),
  ])('%s matches app.manifest', (where, get) => {
    expect(get()).toBe(version);
  });

  test('[install] build is derived from the version, so every release raises it', () => {
    const [major, minor, patch] = version.split('.').map(Number);
    expect(minor).toBeLessThan(100);
    expect(patch).toBeLessThan(100);
    expect(confValue(appConf, 'install', 'build')).toBe(String(major * 10000 + minor * 100 + patch));
  });
});
