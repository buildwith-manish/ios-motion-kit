import {describe, expect, it} from 'vitest';
import {checkEpisode, compileEpisode, validNames, STYLE_PACKS, STYLE_PACK_NAMES, GAIN_LOSS_MIN_LUM_RATIO, MOTION_SCALE, checkPropsDensity, contrastFailures, deltaColor, gainLossMark, midnight, mono, light, motionFor, packTheme, resolvePackLook, styleOf, themeFromPack, validateLook, validateOverrides, lum, parseColor} from '../../src/kit';
import {EPISODE_LOOKS} from '../../src/kit/project/types';

const lr = (a: string, b: string) => { const [x, y] = [lum(parseColor(a).rgb), lum(parseColor(b).rgb)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('style packs', () => {
  it('has the planned packs', () => {
    expect(STYLE_PACK_NAMES).toHaveLength(15);
    for (const n of ['systemDark', 'systemLight', 'systemDarkBlue', 'systemLightTeal', 'systemDarkIndigo', 'money']) expect(STYLE_PACK_NAMES).toContain(n);
  });
  it('tinted packs change only the accent', () => {
    for (const a of ['dark', 'light'] as const) {
      const base = STYLE_PACKS.systemDark.palette[a], t = STYLE_PACKS.systemDarkPink.palette[a];
      expect({...t, accent: ''}).toEqual({...base, accent: ''});
      expect(t.accent).not.toBe(base.accent);
    }
  });
  for (const name of STYLE_PACK_NAMES) for (const a of ['dark', 'light'] as const) {
    it(`${name}/${a}: contrast passes, gain and loss are distinct`, () => {
      const t = themeFromPack(STYLE_PACKS[name], a);
      expect(contrastFailures(t)).toEqual([]);
      expect(lr(t.style!.gain, t.style!.loss)).toBeGreaterThanOrEqual(GAIN_LOSS_MIN_LUM_RATIO - 0.01);
      expect(lr(t.style!.gainFill, t.style!.lossFill)).toBeGreaterThanOrEqual(GAIN_LOSS_MIN_LUM_RATIO - 0.01);
      expect(t.safeArea).toEqual(midnight.safeArea);
      expect(t.canvas).toEqual(midnight.canvas);
    });
  }
  it('is deterministic', () => {
    expect(themeFromPack(STYLE_PACKS.money, 'light')).toEqual(themeFromPack(STYLE_PACKS.money, 'light'));
  });
});

describe('motion personality', () => {
  it('normal keeps the base tokens, calm is slower, punchy is snappier', () => {
    expect(motionFor(midnight.motion, 'normal')).toBe(midnight.motion);
    const calm = motionFor(midnight.motion, 'calm'), punchy = motionFor(midnight.motion, 'punchy');
    expect(calm.spring.SNAPPY).toBeGreaterThan(midnight.motion.spring.SNAPPY);
    expect(punchy.spring.SNAPPY).toBeLessThan(midnight.motion.spring.SNAPPY);
    expect(punchy.stagger.base).toBeLessThan(calm.stagger.base);
    expect(MOTION_SCALE.normal).toEqual({spring: 1, stagger: 1, duration: 1});
  });
  it('is applied by the pack theme', () => {
    expect(themeFromPack(STYLE_PACKS.systemDark, 'dark', {motion: 'punchy'}).motion.spring.SMOOTH).toBeLessThan(0.5);
  });
});

describe('look validation', () => {
  const legacy = EPISODE_LOOKS;
  it('accepts legacy names, pack names and extends', () => {
    expect(validateLook('ocean', legacy)).toEqual([]);
    expect(validateLook('systemDarkTeal', legacy)).toEqual([]);
    expect(validateLook({extends: 'money', overrides: {accent: '#FF6A00', motion: 'punchy'}}, legacy)).toEqual([]);
  });
  it('lists valid names for an unknown look', () => {
    const [i] = validateLook('neon', legacy);
    expect(i.message).toContain('ocean, aurora, graphite, paper, systemDark');
  });
  it('rejects unknown extends, override keys and bad values', () => {
    expect(validateLook({extends: 'neon'}, legacy)[0].message).toContain('systemDark');
    expect(validateLook({extends: 'money', overrides: {glass: 'x'}}, legacy)[0]).toMatchObject({path: 'look.overrides.glass'});
    expect(validateLook({extends: 'money', overrides: {accent: 'red'}}, legacy)[0].message).toContain('6-digit hex');
    expect(validateLook({extends: 'money', overrides: {motion: 'fast'}}, legacy)[0].message).toContain('calm, normal, punchy');
  });
  it('keeps every sensible accent passing contrast', () => {
    for (const accent of ['#FF6A00', '#7A5CF0', '#00C2A8', '#E8453C'])
      expect(validateOverrides(STYLE_PACKS.systemDark, {accent}, 'look.overrides')).toEqual([]);
  });
  it('rejects an accent that would break contrast, naming the failing row', () => {
    const issues = validateOverrides(STYLE_PACKS.systemDark, {accent: '#FFD60A'}, 'look.overrides');
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toMatch(/breaks contrast in the dark appearance: tertiary on canvas\/accent/);
  });
  it('resolves packs and leaves legacy looks alone', () => {
    expect(resolvePackLook('ocean')).toBeUndefined();
    expect(resolvePackLook({extends: 'money', overrides: {motion: 'calm'}})?.pack.name).toBe('money');
    expect(packTheme('ocean')).toBeUndefined();
    expect(packTheme('money', {fps: 30, width: 1080, height: 1920})?.canvas.height).toBe(1920);
  });
});

describe('style api', () => {
  it('styleOf works on old themes and pack themes', () => {
    expect(styleOf(midnight)).toMatchObject({motion: 'normal', density: 'balanced', appearance: 'dark'});
    expect(styleOf(light).appearance).toBe('light');
    expect(styleOf(mono).gain).toBe(mono.colors.semantic.positive);
    expect(styleOf(themeFromPack(STYLE_PACKS.money)).pack).toBe('money');
  });
  it('gain/loss always carry an arrow and a sign', () => {
    expect(gainLossMark(2)).toEqual({kind: 'gain', arrow: '▲', sign: '+'});
    expect(gainLossMark(-2)).toEqual({kind: 'loss', arrow: '▼', sign: '−'});
    expect(gainLossMark(0).kind).toBe('flat');
    const t = themeFromPack(STYLE_PACKS.money);
    expect(deltaColor(t, 1)).toBe(t.style!.gain);
    expect(deltaColor(t, -1)).toBe(t.style!.loss);
  });
  it('density limits flag long text', () => {
    expect(checkPropsDensity({title: 'x'.repeat(50)}, 'airy')).toHaveLength(1);
    expect(checkPropsDensity({title: 'x'.repeat(50)}, 'balanced')).toEqual([]);
    expect(checkPropsDensity({bullets: [1, 2, 3, 4, 5]}, 'airy')).toHaveLength(1);
  });
});

describe('project look and registry', () => {
  const manifest = {datasets: []} as never;
  const base = {version: 1, name: 'x', format: 'long', scenes: [{id: 'a', type: 'hook', duration: 3, props: {title: 'Hi'}}]};
  const check = (over: Record<string, unknown>, scenes?: unknown[]) => checkEpisode({...base, look: 'ocean', ...over, ...(scenes ? {scenes} : {})}, {file: 'video.project.json', manifest});
  it('keeps legacy looks valid and compiles them unchanged', () => {
    expect(check({})).toEqual([]);
    const c = compileEpisode({...base, look: 'ocean'}, {file: 'f', manifest});
    expect(c.stylePack).toBeUndefined();
    expect([c.atmosphere, c.finish]).toEqual(['deep-ocean', 'light']);
  });
  it('accepts pack looks and records them in the compiled episode', () => {
    expect(check({look: {extends: 'money', overrides: {accent: '#FF6A00'}}})).toEqual([]);
    const c = compileEpisode({...base, look: {extends: 'systemLightPink', overrides: {motion: 'punchy'}}}, {file: 'f', manifest});
    expect(c.stylePack).toEqual({name: 'systemLightPink', overrides: {motion: 'punchy'}});
    expect(c.atmosphere).toBe('soft-light');
  });
  it('fails an unknown look with `file: path: message` listing valid values', () => {
    const [i] = check({look: 'neon'});
    expect(i).toMatchObject({file: 'video.project.json', path: 'look'});
    expect(i.message).toMatch(/ocean.*systemDark.*money/);
  });
  it('fails unknown registry names and lists the valid ones', () => {
    const [i] = check({skin: 'glassy'});
    expect(i).toMatchObject({path: 'skin'});
    expect(i.message).toContain('valid: glass, flat, outline, gradient, minimal');
    const [j] = check({}, [{id: 'a', type: 'hook', duration: 3, props: {title: 'Hi', layout: 'wide'}}]);
    expect(j.path).toBe('scenes[0].props.layout');
    expect(validNames('look')).toContain('money');
    expect(validNames('sceneType')).toContain('stat');
  });
  it('ignores object-valued transition/camera (existing scene fields)', () => {
    expect(check({}, [{id: 'a', type: 'hook', duration: 3, props: {title: 'Hi', transition: false, camera: {to: 1.1}}}])).toEqual([]);
  });
  it('applies density limits only to pack looks', () => {
    const long = [{id: 'a', type: 'hook', duration: 3, props: {title: 'x'.repeat(60)}}];
    expect(check({look: 'ocean'}, long)).toEqual([]);
    expect(check({look: {extends: 'systemDark'}}, long)).toEqual([]);
    expect(check({look: {extends: 'systemDark', overrides: {}}}, [{id: 'a', type: 'hook', duration: 3, props: {title: 'x'.repeat(90)}}])[0].message).toContain('balanced density');
  });
});
