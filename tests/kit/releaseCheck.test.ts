import {describe, expect, it} from 'vitest';
// @ts-expect-error plain ESM script without types
import {CHECKS, fromBudget, fromContrast, fromExit, fromFindings, fromLoudness, summarize} from '../../scripts/kit_release_check_lib.mjs';

const comp = (findings: unknown[], warnings: unknown[] = []) => ({compositions: [{sampledFrames: 3, findings, budget: {warnings}}]});

describe('release check verdicts', () => {
  it('fails on missing or empty evidence', () => {
    for (const rule of [fromFindings, fromContrast, fromBudget, fromLoudness]) {
      expect(rule(undefined).ok).toBe(false);
      expect(rule({compositions: [], results: []}).ok).toBe(false);
    }
    expect(fromFindings({compositions: [{sampledFrames: 0, findings: []}]}).ok).toBe(false);
    expect(fromExit({status: 2, output: 'missing'}).ok).toBe(false);
    expect(fromExit({status: null, output: ''}).ok).toBe(false);
  });
  it('judges findings, contrast status and budget', () => {
    expect(fromFindings(comp([])).ok).toBe(true);
    expect(fromFindings(comp([{}])).ok).toBe(false);
    expect(fromContrast(comp([{status: 'transient'}])).ok).toBe(true);
    expect(fromContrast(comp([{status: 'fail'}])).ok).toBe(false);
    expect(fromBudget(comp([], [{detail: 'x'}])).ok).toBe(false);
  });
  it('only accepts loudness measured against -14 LUFS / -1 dBTP', () => {
    const r = {results: [{ok: true, measure: {integrated: -14, truePeak: -2}}]};
    expect(fromLoudness({...r, target: {integrated: -14, truePeak: -1}}).ok).toBe(true);
    expect(fromLoudness({...r, target: {integrated: -20, truePeak: -1}}).ok).toBe(false);
  });
  it('is ready only when all nine checks pass', () => {
    const all = Object.fromEntries(CHECKS.map((c: string) => [c, {ok: true, detail: ''}]));
    expect(summarize(all).ready).toBe(true);
    expect(summarize({...all, banding: undefined}).ready).toBe(false);
  });
});
