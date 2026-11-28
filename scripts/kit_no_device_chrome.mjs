import {readdirSync, readFileSync} from 'node:fs';
import {extname, join, relative} from 'node:path';

const sourceRoot = join(process.cwd(), 'src');
const sourceExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.md', '.css']);
const forbidden = [
  /\bDynamicIsland\b/i,
  /\bHomeIndicator\b/i,
  /\bStatusBar\b/i,
  /\bPhoneFrame\b/i,
  /\bDeviceFrame\b/i,
  /\bNotch\b/i,
  /\bCameraCutout\b/i,
  /\bdevice[\s_-]*chrome\b/i,
  /\bdevice[\s_-]*frame\b/i,
  /\bphone[\s_-]*frame\b/i,
  /\bstatus[\s-]*bar\b/i,
  /\bhome[\s-]*indicator\b/i,
  /\bcamera[\s-]*cutout\b/i,
  /\bbezel\b/i,
];

const filesUnder = (directory) => readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
  const path = join(directory, entry.name);
  if (entry.isDirectory()) return filesUnder(path);
  return sourceExtensions.has(extname(path)) ? [path] : [];
});

// The device module (kit/device) and its scene template are the one place device-style chrome is intended.
const allowed = ['src/kit/device/', 'src/kit/scenes/deviceTemplate.tsx'];
const findings = [];
for (const path of filesUnder(sourceRoot)) {
  const rel = relative(process.cwd(), path).split('\\').join('/');
  if (allowed.some((a) => rel.startsWith(a))) continue;
  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    if (forbidden.some((pattern) => pattern.test(line))) {
      findings.push(`${relative(process.cwd(), path)}:${index + 1}: ${line.trim()}`);
    }
  });
}

if (findings.length) {
  console.error(`Forbidden device-style chrome references found (${findings.length}):\n${findings.join('\n')}`);
  process.exitCode = 1;
} else {
  console.log('No forbidden device-style chrome references found in src/.');
}
