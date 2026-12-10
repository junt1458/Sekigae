import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline/promises';
import { confirmManualPosture, inspectPng, opaquePng, shotNames, validateProfiles } from './screenshot-support.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({ options: {
  os: { type: 'string' }, profile: { type: 'string', multiple: true },
  'ios-app': { type: 'string' }, 'android-apk': { type: 'string' },
  'ios-runtime': { type: 'string' }, 'android-image': { type: 'string' },
  'duo-device-type': { type: 'string' },
  list: { type: 'boolean' }, 'dry-run': { type: 'boolean' },
} });
const config = JSON.parse(readFileSync(join(root, 'screenshots/profiles.json'), 'utf8'));
const allProfiles = validateProfiles(config);
if (values.os && !['ios', 'android', 'all'].includes(values.os)) throw new Error('--os must be ios, android or all');
for (const id of values.profile ?? []) {
  if (!allProfiles.some(p => p.id === id)) throw new Error(`Unknown profile: ${id}`);
}
const profiles = allProfiles.filter(p => (!values.os || values.os === 'all' || values.os === p.os) &&
  (!values.profile || values.profile.includes(p.id)));
if (!profiles.length) throw new Error('No matching profiles');
if (values.list || values['dry-run']) {
  for (const p of profiles) console.log(`${p.os}/${p.id}: ${p.width}×${p.height} — ${p.purpose}`);
  process.exit(0);
}
if (process.platform !== 'darwin') throw new Error('Native store screenshots require macOS. Use --list / --dry-run elsewhere.');
if (profiles.some(p => p.manualPosture) && !process.stdin.isTTY) {
  throw new Error('Duoの開閉確認には対話端末が必要です。ターミナルから実行するか、--profileでDuo以外を指定してください。');
}
async function ask(message) {
  const reader = createInterface({ input: process.stdin, output: process.stdout });
  const abort = new AbortController();
  reader.once('SIGINT', () => abort.abort());
  reader.once('close', () => abort.abort());
  try { return await reader.question(message, { signal: abort.signal }); }
  finally { reader.close(); }
}
function run(command, args, options = {}) {
  const output = execFileSync(command, args, { cwd: root, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], ...options });
  return typeof output === 'string' ? output.trim() : '';
}
run('maestro', ['--version']);
for (const os of new Set(profiles.map(p => p.os))) {
  const artifact = values[os === 'ios' ? 'ios-app' : 'android-apk'];
  if (!artifact || !existsSync(resolve(artifact))) throw new Error(`Provide existing --${os === 'ios' ? 'ios-app (.app)' : 'android-apk (.apk)'}`);
}
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(homedir(), 'Library/Android/sdk');
const adb = join(sdk, 'platform-tools/adb');
const emulator = join(sdk, 'emulator/emulator');
const avdmanager = join(sdk, 'cmdline-tools/latest/bin/avdmanager');
const image = values['android-image'] || `system-images;android-36;google_apis;${process.arch === 'arm64' ? 'arm64-v8a' : 'x86_64'}`;
let runtime;
if (profiles.some(p => p.os === 'ios')) {
  const runtimes = JSON.parse(run('xcrun', ['simctl', 'list', 'runtimes', '--json'])).runtimes
    .filter(r => r.isAvailable && r.identifier.includes('.iOS-'));
  runtime = values['ios-runtime'] ? runtimes.find(r => r.identifier === values['ios-runtime']) :
    runtimes.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }))[0];
  if (!runtime) throw new Error('Install an iOS simulator runtime in Xcode, or check --ios-runtime');
}
const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
const output = join(root, 'store-screenshots', runId);
mkdirSync(output, { recursive: true });
function findShots(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? findShots(path) : path.endsWith('.png') ? [path] : [];
  });
}
const manifest = { capturedAt: new Date().toISOString(), specifications: config, captures: [] };
for (const profile of profiles) {
  let device, emulatorProcess;
  const target = join(output, profile.os, profile.id);
  mkdirSync(target, { recursive: true });
  try {
    if (profile.os === 'ios') {
      const types = JSON.parse(run('xcrun', ['simctl', 'list', 'devicetypes', '--json'])).devicetypes;
      const typeName = profile.manualPosture && values['duo-device-type'] ? values['duo-device-type'] : profile.deviceType;
      const type = types.find(t => t.name === typeName || t.identifier === typeName);
      if (!type) throw new Error(`Xcode lacks simulator type: ${typeName}. Duo対応Xcodeを用意し、必要なら--duo-device-typeで実際の名前／識別子を指定してください。`);
      // Always create our own empty device; never clear an existing user's device.
      device = run('xcrun', ['simctl', 'create', `SekigaeShots-${profile.id}-${runId}`, type.identifier, runtime.identifier]);
      run('xcrun', ['simctl', 'boot', device]);
      run('xcrun', ['simctl', 'bootstatus', device, '-b'], { stdio: 'inherit' });
      run('xcrun', ['simctl', 'status_bar', device, 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100']);
      run('xcrun', ['simctl', 'install', device, resolve(values['ios-app'])]);
      if (profile.manualPosture) {
        run('xcrun', ['simctl', 'launch', device, 'net.junki-t.SekigaeApp']);
        run('open', ['-a', 'Simulator', '--args', '-CurrentDeviceUDID', device]);
        await confirmManualPosture(profile, ask, () => {
          const check = join(target, 'posture-check.png');
          run('xcrun', ['simctl', 'io', device, 'screenshot', '--type=png', check]);
          inspectPng(opaquePng(readFileSync(check)), profile);
        });
      }
    } else {
      const name = `SekigaeShots-${profile.id}-${runId}`;
      // A private AVD home prevents touching or overwriting any existing AVD.
      const avdHome = join(target, 'avd');
      mkdirSync(avdHome);
      const env = { ...process.env, ANDROID_AVD_HOME: avdHome };
      run(avdmanager, ['create', 'avd', '--name', name, '--package', image], { input: 'no\n', env });
      const avdConfig = join(avdHome, `${name}.avd`, 'config.ini');
      const settings = new Map(readFileSync(avdConfig, 'utf8').split('\n').filter(line => line.includes('=')).map(line => {
        const index = line.indexOf('='); return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
      }));
      for (const [key, value] of Object.entries({
        'hw.lcd.width': profile.height, 'hw.lcd.height': profile.width,
        'hw.lcd.density': profile.density, 'hw.keyboard': 'yes',
        'hw.gpu.enabled': 'yes', 'hw.gpu.mode': 'auto', 'skin.dynamic': 'yes',
      })) settings.set(key, String(value));
      writeFileSync(avdConfig, [...settings].map(([key, value]) => `${key}=${value}`).join('\n') + '\n');
      const connected = run(adb, ['devices']);
      let port = 5554;
      while (connected.includes(`emulator-${port}`)) port += 2;
      device = `emulator-${port}`;
      emulatorProcess = spawn(emulator, ['-avd', name, '-port', String(port), '-no-snapshot', '-no-boot-anim',
        '-skin', `${profile.height}x${profile.width}`], {
        env, stdio: 'ignore',
      });
      emulatorProcess.on('error', error => console.error(error.message));
      run(adb, ['-s', device, 'wait-for-device'], { timeout: 180000 });
      // Device readiness, not a fixed rendering delay. Shell exits on timeout.
      run(adb, ['-s', device, 'shell',
        'for i in $(seq 1 180); do [ "$(getprop sys.boot_completed)" = "1" ] && exit 0; sleep 1; done; exit 1'], { timeout: 190000 });
      run(adb, ['-s', device, 'shell', 'settings', 'put', 'system', 'system_locales', 'ja-JP']);
      run(adb, ['-s', device, 'install', resolve(values['android-apk'])]);
    }
    run('maestro', ['--device', device, 'test', '--test-output-dir', join(target, 'raw'),
      '-e', `APP_ID=${profile.os === 'ios' ? 'net.junki-t.SekigaeApp' : 'net.junki_t.sekigae'}`,
      join(root, 'screenshots/store.yaml')], { stdio: 'inherit', timeout: 600000 });
    const files = findShots(join(target, 'raw'));
    for (const name of shotNames) {
      const matches = files.filter(path => path.endsWith(`/${name}.png`));
      if (matches.length !== 1) throw new Error(`Expected one capture for ${name}, found ${matches.length}`);
      const rgb = opaquePng(readFileSync(matches[0]));
      const metadata = inspectPng(rgb, profile);
      writeFileSync(join(target, `${name}.png`), rgb);
      manifest.captures.push({ profile: profile.id, os: profile.os, file: `${profile.os}/${profile.id}/${name}.png`, ...metadata });
    }
    writeFileSync(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(`Verified: ${profile.id} (${shotNames.length} PNGs)`);
  } finally {
    // Only devices created by this invocation are shut down; retained for debugging.
    if (device) {
      try {
        if (profile.os === 'ios') run('xcrun', ['simctl', 'shutdown', device]);
        else if (emulatorProcess) run(adb, ['-s', device, 'emu', 'kill']);
      } catch { /* Preserve the original failure; cleanup is best effort. */ }
    }
    if (emulatorProcess) emulatorProcess.kill();
  }
}
writeFileSync(join(output, 'COMPLETE'), `${manifest.captures.length} verified screenshots\n`);
console.log(`Complete: ${output}`);
