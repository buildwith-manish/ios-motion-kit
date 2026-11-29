#!/usr/bin/env node
/**
 * Validates config.cuesFile (cues.json from voiceover_sync_v2): schema, sorted times, no negatives, unique ids, lines inside the
 * audio duration, status OK, land inside its line. Exit 1 on errors (warnings are printed), 2 when the file is missing.
 *   node scripts/pipeline/cues_check.mjs [--root <repo>] [--config <file>] [--file cues.json] [--audio-duration <s>]
 */
import fs from 'node:fs';
import {fail, init} from './lib.mjs';
import {checkCues} from './cues_lib.mjs';

const {cfg, args, at} = init(undefined, {file: 'value', 'audio-duration': 'value'});
const file = args.file ?? at(cfg.cuesFile);
if (!fs.existsSync(file)) fail(`${file} not found (config.cuesFile). Export cues.json from the voiceover_sync_v2 notebook.`, 2);
let data;
try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { fail(`${file}: not valid JSON (${e.message})`); }
const {errors, warnings} = checkCues(data, {audioDuration: args['audio-duration'] === undefined ? undefined : Number(args['audio-duration'])});
for (const w of warnings) console.error(`warning: ${w}`);
if (errors.length) fail(`${file}: ${errors.length} error(s)\n  ${errors.join('\n  ')}`);
console.log(`${file}: ok (${data.events.length} events, ${data.lines.length} lines, ${data.words.length} words${data.beats ? `, ${data.beats.beats?.length ?? 0} beats` : ', no beats'})`);
