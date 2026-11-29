// Layout lint: the design rules (min text 28 px, labels >= 36, hero 120-200, hero zone >= 60%, max 3 secondary,
// nothing in the rail/footer strips, no overlaps, chips one at a time) on sampled frames.
//   node scripts/kit_layout_lint.mjs --comp Kit-Scenes-Demo [--config my.json] [--times 2,7] [--no-fail]
// Tag scene elements: data-qa-role="hero|label|support|secondary|chip|rail|footer". Untagged text is only checked against the floor.
// Exit code: 0 clean, 1 findings, 2 could not run.
import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {fail, loadKit, parseArgs} from './kit_qa_common.mjs';
import {runSampled, SAMPLED_SPEC, SAMPLED_USAGE} from './kit_qa_sampled.mjs';
import {BUDGET_DEFAULTS, BUDGET_LABELS, budgetFrame, checkConfig, checkMaxSimultaneous, lintFrame, worstBudget} from './kit_layout_lint_rules.mjs';

const usage = `usage: node scripts/kit_layout_lint.mjs (--comp <id[,id]> | --all) [options]\n  --strict          scene-budget warnings (hero 1, secondary 3, rail/footer 1, effects 2, text blocks 6) fail the run (or \"strict\": true in the config)\n  --config <file>   JSON overriding the thresholds (defaults: scripts/kit_layout_lint.config.json)\n${SAMPLED_USAGE}`;
const args = parseArgs({...SAMPLED_SPEC, config: 'string', strict: 'flag'}, usage);
const here = path.dirname(fileURLToPath(import.meta.url));
const base = JSON.parse(readFileSync(path.join(here, 'kit_layout_lint.config.json'), 'utf8'));
let user = {};
if (args.config) { try { user = JSON.parse(readFileSync(args.config, 'utf8')); } catch (e) { fail(`cannot read --config: ${e.message}`); } }
const merge = (a, b) => Object.fromEntries(Object.keys({...a, ...b}).map((k) => [k, a[k] && b[k] && typeof a[k] === 'object' && typeof b[k] === 'object' ? merge(a[k], b[k]) : b[k] ?? a[k]]));
const cfg = merge(base, user);
const strict = Boolean(args.strict || cfg.strict);
const qa = await loadKit();

const roles = (page) => page.evaluate(() => {
  const domPath = (el) => { const p = []; for (let n = el; n && n !== document.body; n = n.parentElement) p.push(`${n.localName}:${n.parentElement ? [...n.parentElement.children].indexOf(n) : 0}`); return p.reverse().join('/'); };
  const size = (el) => { const cs = getComputedStyle(el); let s = parseFloat(cs.fontSize) || 0; if (el.offsetHeight > 0) s *= el.getBoundingClientRect().height / el.offsetHeight || 1; return s; };
  return [...document.querySelectorAll('[data-qa-role],[data-kit-role]')].filter((el) => getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden').map((el) => {
    let opacity = 1; let ignored = false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) { opacity *= Number(getComputedStyle(n).opacity); if (n.hasAttribute('data-qa-ignore')) ignored = true; }
    const r = el.getBoundingClientRect();
    return {source: el.hasAttribute('data-qa-role') ? 'qa' : 'kit', role: el.getAttribute('data-qa-role') || el.getAttribute('data-kit-role'), path: domPath(el), label: (el.textContent || '').trim().slice(0, 30) || el.getAttribute('data-qa-role') || el.getAttribute('data-kit-role'), box: {left: r.left, top: r.top, right: r.right, bottom: r.bottom}, size: size(el), opacity, ignored};
  });
});

// Scene budget: counts by data-kit-role, effects (computed style or data-kit-effect="blur parallax 3d glow morph"), text blocks.
const budgetDom = (page) => page.evaluate(() => {
  const domPath = (el) => { const p = []; for (let n = el; n && n !== document.body; n = n.parentElement) p.push(`${n.localName}:${n.parentElement ? [...n.parentElement.children].indexOf(n) : 0}`); return p.reverse().join('/'); };
  const chain = (el) => { let opacity = 1; let ignored = false; for (let n = el; n && n.nodeType === 1; n = n.parentElement) { opacity *= Number(getComputedStyle(n).opacity); if (n.hasAttribute('data-qa-ignore')) ignored = true; } return {opacity, ignored}; };
  const shown = (el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; };
  const roles = [...document.querySelectorAll('[data-kit-role]')].filter(shown).map((el) => ({role: el.getAttribute('data-kit-role'), path: domPath(el), ...chain(el)}));
  const effects = []; const texts = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!shown(el)) continue;
    const cs = getComputedStyle(el); const kinds = new Set((el.getAttribute('data-kit-effect') || '').split(/\s+/).filter(Boolean));
    if (/blur\(/.test(cs.filter) || /blur\(/.test(cs.backdropFilter || '')) kinds.add('blur');
    if (/matrix3d\(/.test(cs.transform) || (cs.perspective && cs.perspective !== 'none')) kinds.add('3d');
    for (const sh of [cs.boxShadow, cs.textShadow]) for (const m of (sh || '').matchAll(/rgba?\([^)]*\)\s+0px\s+0px\s+(\d+(?:\.\d+)?)px/g)) if (Number(m[1]) >= 24) kinds.add('glow');
    if (kinds.size) { const c = chain(el); const path = domPath(el); for (const kind of kinds) effects.push({kind, path, ...c}); }
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      const anc = el.closest('[data-kit-role],[data-qa-role]'); const c = chain(el);
      texts.push({block: anc ? domPath(anc) : domPath(el.parentElement || el), tagged: !!anc, label: (el.textContent || '').trim().slice(0, 30), ...c});
    }
  }
  return {roles, effects, texts};
});

const {results, outDir} = await runSampled({
  args, qa,
  async visit({comp, sample, dom, state, page}) {
    state.hits ??= [];
    const portrait = comp.height > comp.width;
    const k = comp.width / (portrait ? cfg.designWidth.portrait : cfg.designWidth.landscape); // screen px per design px
    state.cfg ??= {...cfg, frame: {width: comp.width / k, height: comp.height / k}};
    const sc = (b) => ({left: b.left / k, top: b.top / k, right: b.right / k, bottom: b.bottom / k});
    const texts = dom.texts.filter((t) => t.visibleFraction > 0.5).map((t) => ({path: t.path, text: t.text, size: t.fontSize / k, opacity: t.opacity ?? 1, ignored: t.ignored}));
    const items = (await roles(page)).map((o) => ({...o, box: sc(o.box), size: o.size / k}));
    const qaItems = items.filter((o) => o.source === 'qa');
    const bf = budgetFrame(await budgetDom(page), state.cfg, {strict});
    (state.budget ??= []).push({time: sample.time, counts: bf.counts});
    for (const f of bf.info) state.untagged = [...new Set([...(state.untagged ?? []), f.label])];
    const sim = checkMaxSimultaneous(items, state.cfg);
    if (sim.skipped) { if (!state.warnedNoRoles) { state.warnedNoRoles = true; console.warn(`warn: ${comp.id} has no data-qa-role / data-kit-role elements, max-simultaneous skipped`); } }
    else for (const f of sim.findings) state.hits.push({key: `${f.rule}|${f.path}`, time: sample.time, severity: f.severity, data: f});
    for (const f of lintFrame({texts, items: qaItems}, state.cfg)) state.hits.push({key: `${f.rule}|${f.path}`, time: sample.time, severity: f.severity, data: f});
  },
  async finish({comp, state, samples}) {
    const findings = qa.mergeHits([...(state.hits ?? []), ...checkConfig(state.cfg ?? {...cfg, frame: {width: 1920, height: 1080}}).map((f) => ({key: `${f.rule}|config`, time: 0, severity: f.severity, data: f}))]);
    const worst = worstBudget(state.budget ?? []); const lim = {...BUDGET_DEFAULTS, ...(state.cfg?.budget ?? cfg.budget ?? {})};
    const budgetWarnings = Object.keys(lim).filter((k) => worst[k] && worst[k].max > lim[k]).map((k) => ({rule: `budget-${k}`, label: BUDGET_LABELS[k], detail: `${worst[k].max} ${BUDGET_LABELS[k]}, budget ${lim[k]} (at ${worst[k].time}s)`}));
    return {id: comp.id, sampledFrames: samples.length, findings, budget: {worst, limits: lim, warnings: budgetWarnings, untagged: (state.untagged ?? []).slice(0, 12), untaggedCount: (state.untagged ?? []).length}};
  },
});
const json = path.join(outDir, 'layout-lint.json');
writeFileSync(json, JSON.stringify({generatedAt: new Date().toISOString(), config: cfg, compositions: results}, null, 2));
const rows = results.flatMap((r) => (r.findings.length ? r.findings.map((f) => [r.id, f.worst.rule, f.worst.label, f.worst.detail]) : [[r.id, '-', 'clean', '-']]));
console.log(`\nLayout lint\n${qa.formatTable(['composition', 'rule', 'what', 'detail'], rows)}\n\nJSON: ${path.relative(process.cwd(), json)}`);
const M = ['hero', 'secondary', 'rail', 'footer', 'effects', 'textBlocks'];
const cell = (r, k) => { const w = r.budget.worst[k]; return w ? `${w.max}/${r.budget.limits[k]}${w.max > r.budget.limits[k] ? ' !' : ''}` : '-'; };
console.log(`\nScene budget (max over sampled frames, count/limit, ! = over)\n${qa.formatTable(['scene', 'hero', 'secondary', 'rail', 'footer', 'effects', 'text blocks', 'warnings', 'untagged'], results.map((r) => [r.id, ...M.map((k) => cell(r, k)), String(r.budget.warnings.length), String(r.budget.untaggedCount)]))}`);
const total = results.reduce((n, r) => n + r.budget.warnings.length, 0);
for (const r of results) if (r.budget.warnings.length || r.budget.untaggedCount) console.log(`::notice title=Scene budget ${r.id}::${r.budget.warnings.map((w) => w.detail).join('; ') || 'within budget'}${r.budget.untaggedCount ? ` | untagged text blocks (info): ${r.budget.untagged.slice(0, 5).join(', ')}` : ''}`);
console.log(`::notice title=Scene budget::${total} warning(s) in ${results.length} scene(s)${strict ? ' (strict)' : ''}`);
process.exit(!args['no-fail'] && (results.some((r) => r.findings.length) || (strict && total > 0)) ? 1 : 0);
