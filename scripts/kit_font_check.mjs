// Pure rules for "no fallback font in a frame". Input comes from collectFontState() in kit_qa_page.mjs.
// faces: [{family, weight, status}] (document.fonts); used: [{family, weight, count, sample, loaded}] (text on screen).

/** Problems found, as strings; empty means every kit face is loaded and all on-screen text uses it. */
export const fontProblems = ({faces, used, roles = []}, {family = 'Inter', weights = [400, 500, 600, 700], allowFamilies = []} = {}) => {
  const out = [];
  const mine = faces.filter((f) => f.family === family);
  if (mine.length === 0) out.push(`no "${family}" FontFace registered: every frame would use a fallback font`);
  for (const f of mine) if (f.status !== 'loaded') out.push(`${family} ${f.weight} has status "${f.status}", expected "loaded"`);
  for (const w of weights) if (!mine.some((f) => f.status === 'loaded' && Number(f.weight) === w)) out.push(`${family} ${w}: no loaded face`);
  for (const u of used) {
    if (u.family === family) {
      if (!u.loaded) out.push(`${u.count} text element(s) use ${family} ${u.weight} but document.fonts.check() is false (e.g. "${u.sample}")`);
    } else if (!allowFamilies.includes(u.family)) {
      out.push(`${u.count} text element(s) render in "${u.family}" ${u.weight}, not ${family} (e.g. "${u.sample}")`);
    }
  }
  // document.fonts.check() is true when no face matches, so also require a loaded face with exactly that weight.
  for (const u of used) {
    if (u.family === family && !mine.some((f) => f.status === 'loaded' && Number(f.weight) === Number(u.weight))) out.push(`${u.count} text element(s) use ${family} ${u.weight} but no loaded face has that weight (e.g. "${u.sample}")`);
  }
  // Elements tagged data-kit-role (+ data-kit-weight) must render in the family at the expected weight; heroLight is Inter 400.
  for (const r of roles) {
    if (allowFamilies.includes(r.family)) continue; // type-system families (Inter Display, Nunito) are checked by typeSystemProblems
    const want = r.role === 'heroLight' ? 400 : r.expect;
    if (r.family !== family) out.push(`role "${r.role}" renders in "${r.family}", not ${family}`);
    else if (want && Number(r.weight) !== want) out.push(`role "${r.role}" renders at weight ${r.weight}, expected ${want}`);
    else if (!r.loaded || (want && !mine.some((f) => f.status === 'loaded' && Number(f.weight) === want))) out.push(`role "${r.role}": ${family} ${want ?? r.weight} has no loaded face`);
  }
  return out;
};

/** Faces of the opt-in type system: family -> weights that must be loaded when the family is registered or used. */
export const TYPE_SYSTEM_FAMILIES = {'Inter Display': [400, 500, 600, 700], Nunito: [600, 700]};

/**
 * Problems for the type-system families (Inter Display, Nunito): every registered face is loaded, and a family used on screen has a
 * loaded face of exactly that weight. Pass the same state as fontProblems; add the family names to its allowFamilies.
 */
export const typeSystemProblems = ({faces, used}, families = TYPE_SYSTEM_FAMILIES) => {
  const out = [];
  for (const [family, weights] of Object.entries(families)) {
    const mine = faces.filter((f) => f.family === family);
    if (mine.length === 0) out.push(`no "${family}" FontFace registered: the ios type system would render in a fallback font`);
    for (const f of mine) if (f.status !== 'loaded') out.push(`${family} ${f.weight} has status "${f.status}", expected "loaded"`);
    for (const w of weights) if (!mine.some((f) => f.status === 'loaded' && Number(f.weight) === w)) out.push(`${family} ${w}: no loaded face`);
    for (const u of used) {
      if (u.family !== family) continue;
      if (!u.loaded) out.push(`${u.count} text element(s) use ${family} ${u.weight} but document.fonts.check() is false (e.g. "${u.sample}")`);
      if (!mine.some((f) => f.status === 'loaded' && Number(f.weight) === Number(u.weight))) out.push(`${u.count} text element(s) use ${family} ${u.weight} but no loaded face has that weight (e.g. "${u.sample}")`);
    }
  }
  return out;
};
