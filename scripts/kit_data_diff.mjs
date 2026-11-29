#!/usr/bin/env node
/**
 * Lists the figures that changed between two versions of a dataset file and the scenes that use them.
 *   npm run kit:data-diff -- old.json new.json [--id <datasetId>] [--project video.project.json] [--json]
 * --id defaults to the new file's name without .json; --project defaults to ./video.project.json when it exists.
 * Exit 0 (diff computed, changes or not), 2 could not run. The report also lists the scene fields whose resolved on-screen value moved.
 */
import {existsSync, readFileSync} from 'node:fs';
import {basename, resolve} from 'node:path';
import {loadKit} from './kit_episode_lib.mjs';

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const files = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--id', '--project'].includes(argv[i - 1])));
if (files.length !== 2) { console.error('usage: kit:data-diff -- old.json new.json [--id <datasetId>] [--project video.project.json] [--json]'); process.exit(2); }
const read = (f) => { try { return JSON.parse(readFileSync(resolve(f), 'utf8')); } catch (e) { console.error(`could not run: ${f}: ${e.message}`); process.exit(2); } };
const [oldData, newData] = files.map(read);
const id = opt('--id') ?? basename(files[1]).replace(/\.json$/i, '');
const projPath = opt('--project') ?? (existsSync(resolve('video.project.json')) ? 'video.project.json' : undefined);
const project = projPath ? read(projPath) : undefined;
const kit = await loadKit();
const report = kit.diffReport(id, oldData, newData, project);
console.log(argv.includes('--json') ? JSON.stringify(report, null, 2) : kit.formatDiffReport(report));
if (project && !argv.includes('--json')) {
  const used = new Set(report.changes.flatMap((c) => c.scenes));
  console.log(report.changes.length ? `scenes affected: ${used.size ? [...used].join(', ') : 'none'}` : 'no figures changed');
}
