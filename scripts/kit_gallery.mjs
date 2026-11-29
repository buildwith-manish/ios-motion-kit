// Gallery contact sheet: Kit-Gallery stills (one per pack / skin / chart / layout cell) through the existing review tooling.
//   node scripts/kit_gallery.mjs [--portrait] [--out dist/review]
// Runs kit:review on Kit-Gallery with one time per cell; the sheet is <out>/Kit-Gallery[-Vertical]/contact-sheet.png (CI artifact).
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadGallery} from './kit_gallery_lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const kit = await loadGallery();
const extra = process.argv.slice(2);
const r = spawnSync(process.execPath, [path.join(here, 'kit_review.mjs'), '--comp', 'Kit-Gallery', '--entry', 'src/kit/gallery/entry.tsx', '--times', kit.galleryTimes().join(','), ...extra], {stdio: 'inherit'});
process.exit(r.status ?? 2);
