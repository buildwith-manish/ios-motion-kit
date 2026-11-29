// Pure verdict rules for kit_release_check.mjs. A check passes only on positive evidence: missing / empty reports fail.
export const CHECKS = ['cues-check', 'data-check', 'figures-check', 'scene-budget', 'layout-lint', 'contrast', 'safe-area', 'loudness', 'banding'];
/** Fixed delivery targets; there is deliberately no flag to change them. */
export const MASTER_TARGET = {integrated: -14, truePeak: -1};

const bad = (detail) => ({ok: false, detail});
const good = (detail) => ({ok: true, detail});
const tail = (s) => String(s ?? '').split('\n').map((l) => l.trim()).filter(Boolean).slice(-1)[0] ?? '';

/** Checks judged by exit code (cues, data, figures, banding). */
export const fromExit = ({status, output}) => (status === 0 ? good(tail(output)) : bad(`exit ${status ?? 'signal'}: ${tail(output)}`));

const comps = (report) => {
  const list = report?.compositions;
  return Array.isArray(list) && list.length && list.every((c) => c.sampledFrames !== 0 && Array.isArray(c.findings)) ? list : undefined;
};
const NONE = 'no report (the check did not run to the end)';

/** Layout lint and safe area: any finding fails. */
export const fromFindings = (report) => {
  const list = comps(report);
  if (!list) return bad(NONE);
  const n = list.reduce((a, c) => a + c.findings.length, 0);
  return n ? bad(`${n} finding(s)`) : good('0 findings');
};

/** Contrast: stable failures fail; findings seen only mid-animation are listed (same rule as kit_contrast_check). */
export const fromContrast = (report) => {
  const list = comps(report);
  if (!list) return bad(NONE);
  const all = list.flatMap((c) => c.findings);
  const fails = all.filter((f) => f.status === 'fail').length;
  const detail = `${fails} failure(s), ${all.length - fails} transient`;
  return fails ? bad(detail) : good(detail);
};

export const fromBudget = (report) => {
  const list = comps(report);
  if (!list || !list.every((c) => Array.isArray(c.budget?.warnings))) return bad(NONE);
  const warnings = list.flatMap((c) => c.budget.warnings);
  return warnings.length ? bad(warnings.map((w) => w.detail).join('; ')) : good('within budget');
};

export const fromLoudness = (report) => {
  const r = report?.results;
  if (!Array.isArray(r) || !r.length) return bad(NONE);
  const detail = r.map((x) => `${x.measure?.integrated ?? '?'} LUFS, ${x.measure?.truePeak ?? '?'} dBTP`).join('; ');
  const onTarget = report.target?.integrated === MASTER_TARGET.integrated && report.target?.truePeak === MASTER_TARGET.truePeak;
  return onTarget && r.every((x) => x.ok === true) ? good(detail) : bad(detail);
};

/** Ready only when every known check is present and ok. */
export const summarize = (results) => {
  const rows = CHECKS.map((check) => ({check, ...(results[check] ?? bad('not run'))}));
  return {rows, ready: rows.every((r) => r.ok === true)};
};

export const markdown = ({rows, ready}, title) =>
  `## Release check: ${ready ? 'READY' : 'NOT READY'}\n\n${title}\n\n| check | result | detail |\n|---|---|---|\n${rows.map((r) => `| ${r.check} | ${r.ok ? 'PASS' : 'FAIL'} | ${String(r.detail).replace(/\|/g, '/').replace(/\n/g, ' ').slice(0, 240)} |`).join('\n')}\n`;
