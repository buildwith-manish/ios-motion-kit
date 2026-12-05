import {describe, expect, it} from 'vitest';
import {impactCue} from '../../src/kit/audio/eventSfx';
import {impactAt, impactIsEnabled} from '../../src/kit/motion/impactMath';
import {checkEpisode} from '../../src/kit/project';
import manifest from '../../src/kit/project/sample/data.manifest.json';
import project from '../../src/kit/project/sample/video.project.json';

const episode = (impactAt: unknown) => ({
  ...project,
  datasets: [],
  scenes: [{id: 'impact', type: 'stat', duration: 2, props: {label: 'Value', value: 12, impactAt}}],
});
const projectContext = {file: 'video.project.json', manifest: manifest as never, datasets: {}};

describe('impactAt', () => {
  it('is identity before the beat and after its duration', () => {
    expect(impactAt(0.99, 1)).toEqual({scale: 1, x: 0, y: 0});
    expect(impactAt(1.35001, 1)).toEqual({scale: 1, x: 0, y: 0});
  });

  it('hard clamps scale and shake even with extreme options', () => {
    for (let i = 0; i <= 100; i++) {
      const state = impactAt(1 + i / 200, 1, {duration: 0.5, amplitude: 100, scalePct: 8, shakePx: 100});
      expect(Math.abs(state.scale - 1)).toBeLessThanOrEqual(0.015);
      expect(Math.abs(state.x)).toBeLessThanOrEqual(3);
      expect(Math.abs(state.y)).toBeLessThanOrEqual(3);
    }
  });

  it('returns the same value at 24, 30, and 60 fps for the same second', () => {
    const at = 0.05;
    const outputs = [24, 30, 60].map((fps) => impactAt((fps / 2) / fps, at, {seed: 12}));
    expect(outputs[0]).toEqual(outputs[1]);
    expect(outputs[1]).toEqual(outputs[2]);
  });

  it('uses a repeatable seed-derived shake phase', () => {
    const opts = {seed: 91};
    expect(impactAt(1.07, 1, opts)).toEqual(impactAt(1.07, 1, opts));
    expect(impactAt(1.07, 1, opts)).not.toEqual(impactAt(1.07, 1, {seed: 92}));
  });

  it('disables impacts for the calm tier and for an explicit false switch', () => {
    expect(impactIsEnabled(true, 'calm')).toBe(false);
    expect(impactIsEnabled(true, 'normal')).toBe(true);
    expect(impactIsEnabled(false, 'normal')).toBe(false);
  });

  it('aligns the existing soft hit cue peak to the impact time', () => {
    expect(impactCue(1.25)).toEqual({name: 'impact-soft', at: 1.25, gain: 0.85, anchor: 'peak'});
  });

  it('reports invalid scene impact times with the project file and prop path', () => {
    for (const impactAt of [-0.1, 2, 'soon']) {
      const issues = checkEpisode(episode(impactAt), projectContext);
      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({file: 'video.project.json', path: 'scenes[0].props.impactAt', level: 'error'});
      expect(issues[0].message).toContain('impactAt');
    }
  });
});
