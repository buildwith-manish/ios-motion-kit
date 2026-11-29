// iOS fidelity check. Source scan + project accents (no browser) and a per-scene DOM audit of Kit-Gallery (Chromium).
//   node scripts/kit_ios_check.mjs [--static-only] [--project file ...] [--comp ids] [--out out/ios-check]
// Rules: Inter / Inter Display / Nunito only, weights 400-700, tabular figures on numbers, one accent per scene, hairline borders,
// card radii from theme tokens, no linear easing, no glow or confetti, no Apple assets. Exit 1 on any finding. Writes a table to $GITHUB_STEP_SUMMARY.
import {appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {loadGallery, root} from './kit_gallery_lib.mjs';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const projects = argv.flatMap((a, i) => (a === '--project' ? [argv[i + 1]] : []));
if (!projects.length) for (const p of ['templates/video/video.project.json', 'templates/video/video.project.styled.json', 'src/kit/project/sample/video.project.json']) if (existsSync(path.join(root, p))) projects.push(p);
const outDir = path.resolve(opt('--out', 'out/ios-check'));
const kit = await loadGallery();
const lines = [];
const log = (s = '') => { console.log(s); lines.push(s); };

// 1. Source scan: files created by the visual-flex task (token lint list) + the gallery itself.
const walk = (p) => {
  const abs = path.join(root, p);
  if (!existsSync(abs)) return [];
  if (statSync(abs).isFile()) return [p];
  return readdirSync(abs, {withFileTypes: true}).flatMap((e) => walk(path.join(p, e.name)));
};
const cfg = JSON.parse(readFileSync(path.join(root, 'scripts/kit_token_lint.config.json'), 'utf8'));
const files = [...new Set([...cfg.include, 'src/kit/gallery'].flatMap(walk))].filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('gallery/iosRules.ts'));
const findings = [];
for (const f of files) findings.push(...kit.iosSourceFindings(readFileSync(path.join(root, f), 'utf8'), f));
for (const n of kit.appleAssetNames(walk('public').map((f) => path.basename(f)))) findings.push({rule: 'apple', file: `public/${n}`, message: 'file name looks like an Apple asset'});
for (const p of projects) findings.push(...kit.sceneAccentFindings(JSON.parse(readFileSync(path.join(root, p), 'utf8')), p));
const byRule = new Map();
for (const f of findings) byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f]);
log('## kit:ios-check');
log(`Source scan: ${files.length} files, ${projects.length} project file(s).`);
log('');
log('| rule | findings |\n| --- | --- |');
for (const r of ['fonts', 'weights', 'easing', 'effects', 'apple', 'radius', 'hairline', 'accent']) log(`| ${r} | ${byRule.get(r)?.length ?? 0} |`);
for (const f of findings) log(`- ${f.rule}: ${f.file}${f.line ? `:${f.line}` : ''}: ${f.message}`);
if (findings.length) console.log(`::error title=ios-check source findings::${findings.slice(0, 12).map((f) => `${f.rule} ${f.file}${f.line ? `:${f.line}` : ''}: ${f.message}`).join('%0A').slice(0, 3800)}`);
let bad = findings.length;

// 2. DOM audit: every Kit-Gallery cell in every format.
const rows = [];
const agg = new Map();
if (!flag('--static-only')) {
  const {getBundle, launchPlaywright, openRemotionBrowser, pickCompositions} = await import('./kit_qa_common.mjs');
  const {openCompositionPage, serveDir} = await import('./kit_qa_page.mjs');
  const serveUrl = await getBundle({entry: 'src/kit/gallery/entry.tsx'});
  const pi = await openRemotionBrowser();
  const comps = await pickCompositions({serveUrl, comp: opt('--comp', 'Kit-Gallery,Kit-Gallery-Vertical,Kit-Gallery-Square'), puppeteerInstance: pi});
  await pi.close({silent: true});
  const server = await serveDir(serveUrl);
  const browser = await launchPlaywright();
  const collect = (page, hairMax) => page.evaluate(({hairMax}) => {
    const skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE', 'HEAD']);
    const NUM = /^[\s$€£¥+\-−–.,%()/:×x↑↓▲▼]*\d[\d\s$€£¥+\-−–.,%()/:kKmMbBx×↑↓▲▼]*$/;
    const used = new Map(), colors = new Map(), numbers = [], borders = [], glows = [];
    const chroma = (c) => { const m = /rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(c); if (!m) return false; const [r, g, b] = [m[1], m[2], m[3]].map((v) => Number(v) / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx - mn > 0.15; };
    const shadows = (v) => (v && v !== 'none' ? v.split(/,(?![^(]*\))/) : []);
    for (const el of document.querySelectorAll('body *')) {
      if (skip.has(el.tagName.toUpperCase())) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const svg = el instanceof SVGElement;
      const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
      if (!svg) for (const side of ['Top', 'Right', 'Bottom', 'Left']) { const w = parseFloat(cs[`border${side}Width`]); if (cs[`border${side}Style`] !== 'none' && w > hairMax) borders.push({width: w, sample: (el.getAttribute('data-kit-role') ?? el.tagName).slice(0, 30)}); }
      for (const s of [...shadows(cs.boxShadow), ...shadows(cs.textShadow)]) {
        const m = /(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/.exec(s);
        if (m && Number(m[2]) === 0 && Number(m[3]) === 0 && Number(m[4]) >= 12 && chroma(m[1])) glows.push({sample: (text || el.tagName).slice(0, 30)});
      }
      if (/drop-shadow\([^)]*\)/.test(cs.filter)) { const m = /drop-shadow\((rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/.exec(cs.filter); if (m && Number(m[2]) === 0 && Number(m[3]) === 0 && Number(m[4]) >= 12 && chroma(m[1])) glows.push({sample: el.tagName}); }
      if (!text) continue;
      const family = cs.fontFamily.split(',')[0].trim().replace(/["']/g, '');
      const k = `${family}|${cs.fontWeight}`;
      const u = used.get(k) ?? {family, weight: cs.fontWeight, count: 0, sample: text.slice(0, 30)};
      u.count++; used.set(k, u);
      const color = svg ? cs.fill : cs.color;
      const c = colors.get(color) ?? {color, count: 0, sample: text.slice(0, 30)};
      c.count++; colors.set(color, c);
      if (NUM.test(text)) numbers.push({text: text.slice(0, 20), tabular: /tabular-nums/.test(cs.fontVariantNumeric) || /tnum/.test(cs.fontFeatureSettings)});
    }
    return {used: [...used.values()], textColors: [...colors.values()], numbers, borders, glows};
  }, {hairMax});
  try {
    for (const comp of comps) {
      const view = await openCompositionPage({browser, url: server.url, composition: comp});
      const cells = kit.galleryCells();
      const times = kit.galleryTimes();
      const hairlineMax = Math.round((3 * Math.min(comp.width, comp.height)) / 1080 * 10) / 10;
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        await view.seek(Math.min(comp.durationInFrames - 1, Math.round(times[i] * comp.fps)));
        const state = await collect(view.page, hairlineMax);
        const theme = kit.themeFromPack(kit.STYLE_PACKS[cell.pack], cell.appearance, {}, {fps: comp.fps, width: comp.width, height: comp.height});
        const allowedColors = [theme.colors.accent, theme.style.gain, theme.style.loss, theme.style.gainFill, theme.style.lossFill, theme.colors.onAccent];
        const fs = kit.iosDomFindings(state, {hairlineMax, allowedColors});
        const failed = {};
        for (const f of fs) (failed[f.rule] ??= []).push(f.message);
        rows.push({scene: `${comp.id}/${cell.id}`, label: cell.label, failed});
        for (const f of fs) {
          const key = `${f.rule}: ${f.message.replace(/^\d+ /, '').replace(/\(e\.g\. ".*"\)/, '').replace(/\d+px/g, 'Npx').trim()}`;
          const a = agg.get(key) ?? {scenes: 0, first: `${comp.id}/${cell.id}`, example: f.message};
          if (!a.seen?.has(`${comp.id}/${cell.id}`)) { a.scenes++; (a.seen ??= new Set()).add(`${comp.id}/${cell.id}`); }
          agg.set(key, a);
        }
        bad += fs.length;
      }
      await view.close();
    }
  } finally { await browser.close(); await server.close(); }
  if (agg.size) {
    const msg = [...agg.entries()].map(([k, a]) => `${k} -> ${a.scenes} scene(s), first ${a.first}: ${a.example}`).join('%0A').slice(0, 3800);
    console.log(`::error title=ios-check ${agg.size} distinct finding(s)::${msg}`);
  }
  log('');
  log(`### Scenes (${rows.length} Kit-Gallery stills)`);
  log(kit.iosTable(rows));
  for (const r of rows.filter((x) => Object.keys(x.failed).length)) for (const [rule, msgs] of Object.entries(r.failed)) log(`- ${r.scene} (${r.label}): ${rule}: ${msgs.slice(0, 3).join('; ')}`);
}
log('');
log(bad ? `**FAIL**: ${bad} finding(s)` : '**PASS**: no findings');
mkdirSync(outDir, {recursive: true});
writeFileSync(path.join(outDir, 'ios-check.md'), lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
process.exit(bad ? 1 : 0);
