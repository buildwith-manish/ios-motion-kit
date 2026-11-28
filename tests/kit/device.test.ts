import {describe, expect, it} from 'vitest';
import {sceneSequenceDuration} from '../../src/kit/scenes/sequence';
import type {SceneDefinition} from '../../src/kit/scenes/types';
import {CARD_ASPECT, DEVICE_ASPECT, cardGeometry, deviceGeometry, deviceSceneLayout, fitDevice, formatCardNumber, lockScreenLayout, notificationMotion, notificationSlotY, specularSweep} from '../../src/kit/device/geometry';

describe('device geometry', () => {
  it('keeps screen, island and radii inside the bezel', () => {
    const g = deviceGeometry(844);
    expect(g.width / g.height).toBeCloseTo(DEVICE_ASPECT, 6);
    expect(g.screen.x + g.screen.w + g.bezel).toBeCloseTo(g.width, 6);
    expect(g.screenRadius).toBeCloseTo(g.outerRadius - g.bezel, 6);
    expect(g.island.x + g.island.w / 2).toBeCloseTo(g.width / 2, 6);
    expect(g.island.y).toBeGreaterThan(g.bezel);
    expect(g.island.r).toBeCloseTo(g.island.h / 2, 6);
  });
  it('fits any box in landscape and vertical', () => {
    for (const [w, h] of [[500, 900], [1000, 300], [300, 1000]] as const) {
      const g = fitDevice(w, h);
      expect(g.width).toBeLessThanOrEqual(w + 1e-6);
      expect(g.height).toBeLessThanOrEqual(h + 1e-6);
    }
    expect(() => fitDevice(0, 10)).toThrow(RangeError);
  });
  it('lays out the lock screen stack top to bottom', () => {
    const L = lockScreenLayout(390, 800);
    expect(L.bannerX * 2 + L.bannerW).toBeCloseTo(390, 6);
    expect(L.timeY).toBeGreaterThan(L.dateY);
    expect(notificationSlotY(L, 2) - notificationSlotY(L, 1)).toBeCloseTo(L.bannerH + L.bannerGap, 6);
    expect(notificationSlotY(L, 2) + L.bannerH).toBeLessThan(800);
  });
  it('slides notifications in with a stagger', () => {
    const a = notificationMotion(0.2, 0.2, 0, 0.2, 0.5, 30);
    expect(a.progress).toBe(0);
    expect(a.y).toBe(30);
    const late = notificationMotion(3, 0.2, 2, 0.2, 0.5, 30);
    expect(late.progress).toBeGreaterThan(0.99);
    expect(notificationMotion(0.4, 0.2, 1, 0.2, 0.5, 30).progress).toBe(0);
    expect(notificationMotion(5, 0, 0, 0.2, 0.5, 30, 4).opacity).toBeLessThan(0.01);
  });
  it('builds card proportions and a bounded sweep', () => {
    const c = cardGeometry(360);
    expect(c.width / c.height).toBeCloseTo(CARD_ASPECT, 6);
    expect(c.chip.x + c.chip.w).toBeLessThan(c.width);
    expect(c.numberY).toBeLessThan(c.holderY);
    expect(specularSweep(0.5, 1, 1).opacity).toBe(0);
    expect(specularSweep(1.5, 1, 1).opacity).toBeCloseTo(1, 6);
    expect(specularSweep(1.5, 1, 1).x).toBeCloseTo(0.5, 6);
    expect(specularSweep(3, 1, 1).opacity).toBe(0);
    expect(() => specularSweep(0, 0, 0)).toThrow(RangeError);
  });
  it('formats and masks card numbers', () => {
    expect(formatCardNumber('4242 4242 4242 4242')).toBe('•••• •••• •••• 4242');
    expect(formatCardNumber('4242424242424242', false)).toBe('4242 4242 4242 4242');
  });
  it('splits the scene by orientation', () => {
    const l = deviceSceneLayout(1600, 800);
    expect(l.landscape).toBe(true);
    expect(l.object.x + l.object.w).toBeLessThan(l.text.x);
    const v = deviceSceneLayout(800, 1600);
    expect(v.landscape).toBe(false);
    expect(v.object.y + v.object.h).toBeLessThan(v.text.y);
  });
  it('accepts a device scene in the sequence layout', () => {
    const scenes: SceneDefinition[] = [{id: 'd', type: 'device', duration: 5, title: 'T'}, {id: 'c', type: 'device', object: 'walletCard', duration: 4, title: 'C'}];
    expect(sceneSequenceDuration(scenes, {transitionDuration: 0.5})).toBe(8.5);
  });
});
