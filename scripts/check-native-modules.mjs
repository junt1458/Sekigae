import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

for (const platform of ['apple', 'android']) {
  const output = execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['--no-install', 'expo-modules-autolinking', 'resolve', '--platform', platform, '--json'],
    { encoding: 'utf8' });
  const resolved = JSON.parse(output);
  const module = resolved.modules.find(m => m.packageName === 'sekigae-legacy-storage');
  assert.ok(module, `Legacy storage module is not linked on ${platform}`);
  const classes = platform === 'apple'
    ? module.modules.map(m => m.class)
    : module.projects.flatMap(p => p.modules.map(m => m.classifier));
  assert.ok(classes.some(name => name.endsWith('SekigaeLegacyStorageModule')),
    `Legacy storage native class is not registered on ${platform}`);
  console.log(`${platform}: legacy storage module linked`);
}
