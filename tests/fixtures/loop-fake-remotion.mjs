// Stand-in for `remotion` used by tests/kit/loopCheckCli.test.ts (LOOP_CHECK_REMOTION="node <this file>"). It renders NOTHING: `compositions` prints a table in the format of
// @remotion/cli's print-compositions, and `still` writes a tiny synthetic PNG chosen by the composition's "scene". FAKE_COMPS = JSON list of
// {id, width, height, fps, frames, scene}. Scenes: loops (a small ball steps along, the join is an ordinary step), jump (from frame 1 on the bottom fifth is red, so the
// clip ends differently from how it starts: a cut at the join, while the last steps are quiet), glitch (only the last frame differs: the step into it is as big as the join),
// static (nothing moves), dup (last frame identical to the first, the frame before differs).
// "failstill": true makes `still` exit 1 for that composition.
import {writeFileSync} from 'node:fs';
import {encodePng} from '../../scripts/loop_check_png.mjs';

const comps = JSON.parse(process.env.FAKE_COMPS ?? '[]');
const [cmd, , id, file, frameArg] = process.argv.slice(2);

if (cmd === 'compositions') {
  const w = Math.max(...comps.map((c) => c.id.length)) + 4;
  console.log('\nThe following compositions are available:\n');
  console.log(comps.map((c) => (c.frames === 1 ? [c.id.padEnd(w), ''.padEnd(8), `${c.width}x${c.height}`.padEnd(15), 'Still'] : [c.id.padEnd(w), String(c.fps).padEnd(8), `${c.width}x${c.height}`.padEnd(15), `${c.frames} (${(c.frames / c.fps).toFixed(2)} sec)`]).join('')).join('\n'));
  process.exit(0);
}
if (cmd === 'still') {
  const c = comps.find((x) => x.id === id);
  if (!c) { console.error(`no composition ${id}`); process.exit(1); }
  if (c.failstill) { console.error('Error: browser crashed'); process.exit(1); }
  const frame = Number(/--frame=(\d+)/.exec(frameArg)?.[1]);
  const W = 54, H = c.width > c.height ? 30 : 96;
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) data.set([20, 30, 40, 255], i * 4);
  const rect = (x0, y0, w, h, rgba) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) data.set(rgba, (y * W + x) * 4); };
  const last = c.frames - 1;
  if (c.scene === 'loops') rect(Math.round((frame / c.frames) * 40), 40, 3, 3, [255, 255, 255, 255]);
  else if (c.scene === 'jump' || c.scene === 'glitch') { rect(10, 10, 3, 3, [255, 255, 255, 255]); if (c.scene === 'jump' ? frame > 0 : frame === last) rect(0, Math.round(H * 0.8), W, H - Math.round(H * 0.8), [200, 40, 40, 255]); }
  else if (c.scene === 'dup') { if (frame !== 0 && frame !== last) rect(0, 0, W, H, [90, 90, 90, 255]); }
  writeFileSync(file, encodePng({width: W, height: H, data}));
  process.exit(0);
}
console.error(`fake remotion: unknown command ${cmd}`);
process.exit(1);
