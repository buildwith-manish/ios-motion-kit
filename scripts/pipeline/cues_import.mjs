#!/usr/bin/env node
/**
 * cues.json (voiceover_sync_v2, Whisper) -> the pipeline's own formats, so vo_layout, Timeline and anchors use the Whisper times.
 *   node scripts/pipeline/cues_import.mjs [--root <repo>] [--config <file>] [--file cues.json] [--force]
 * Writes config.wordsFile ({line id: [[word, seconds from line start]]}, same as vo_words.py, which stays the fallback when there is no
 * cues.json) and <wordsFile>.timed.json ({words: [{text, start, end}], events, beats}) for TimingTimeline / eventCues. Runs the same checks
 * as cues_check first; --force imports despite errors. Then re-run `npm run kit:vo-layout`.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fail, init} from './lib.mjs';
import {checkCues, importCues} from './cues_lib.mjs';

const {cfg, args, at, root} = init(undefined, {file: 'value', force: true});
const file = args.file ?? at(cfg.cuesFile);
if (!fs.existsSync(file)) fail(`${file} not found (config.cuesFile); use npm run kit:vo-words as the fallback`, 2);
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const {errors, warnings} = checkCues(data);
for (const w of warnings) console.error(`warning: ${w}`);
if (errors.length && !args.force) fail(`${file}: ${errors.length} error(s), nothing written (--force to import anyway)\n  ${errors.join('\n  ')}`);
const {words, timed, events, beats} = importCues(data, {fps: cfg.fps});
const write = (dest, obj, indent) => { fs.mkdirSync(path.dirname(dest), {recursive: true}); fs.writeFileSync(dest, JSON.stringify(obj, null, indent) + '\n'); };
const wordsFile = at(cfg.wordsFile);
write(wordsFile, words, 0);
const timedFile = wordsFile.replace(/\.json$/, '') + '.timed.json';
write(timedFile, {words: timed, events, beats}, 0);
console.log(`${path.relative(root, wordsFile)}: ${Object.keys(words).length} lines, ${timed.length} words; ${path.relative(root, timedFile)}: ${events.length} events${beats ? `, ${beats.beats?.length ?? 0} beats` : ''}`);
