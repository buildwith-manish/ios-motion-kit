import {describe, expect, it} from 'vitest';
import type {HostBeat} from '../../src/kit/host/config';
import {hostBehindBox, hostBoxHeight, hostCameraKeyframes} from '../../src/kit/host/depth';
import {HOST_LEAD_SECONDS, HOST_TOTAL_SECONDS} from '../../src/kit/host/timing';
import {HOST_TOKENS} from '../../src/kit/host/tokens';
import {sampleCamera} from '../../src/kit/camera/keyframes';

const beats: HostBeat[] = [
  {at: 2.6, to: 'stunned', side: 'right'},
  {at: 5.5, to: 'stunned', side: 'left', intensity: 0.5},
];

describe('host depth: camera keyframes', () => {
  it('is identity before the first beat starts and holds the final pose after the last beat ends', () => {
    const kf = hostCameraKeyframes(beats, 1080, 1);
    const start = 2.6 - HOST_LEAD_SECONDS;
    const end = 5.5 - HOST_LEAD_SECONDS + HOST_TOTAL_SECONDS;
    expect(sampleCamera(kf, start - 0.5)).toEqual({x: 0, y: 0, scale: 1, rotate: 0});
    const last = sampleCamera(kf, end + 3);
    expect(last.scale).toBeCloseTo(1 + HOST_TOKENS.cameraPush, 9);
    expect(sampleCamera(kf, end)).toEqual(last);
  });

  it('is a pure function of seconds (same pose whatever the fps) and never decreases in scale', () => {
    const kf = hostCameraKeyframes(beats, 1080, 1);
    let prev = 1;
    for (let f = 0; f <= 60 * 8; f++) {
      const a = sampleCamera(kf, f / 60).scale;
      expect(a).toBeGreaterThanOrEqual(prev - 1e-12);
      prev = a;
    }
    for (let f = 0; f <= 30 * 8; f++) expect(sampleCamera(kf, f / 30)).toEqual(sampleCamera(kf, (2 * f) / 60));
  });

  it('keeps the canvas bottom fixed while pushing in (bottom-anchored)', () => {
    const H = 1080;
    const kf = hostCameraKeyframes(beats, H, 1);
    const s = sampleCamera(kf, 99);
    // world point at the canvas bottom (H/2 below centre) maps to s * (H/2 - y)
    expect(s.scale * (H / 2 - s.y)).toBeCloseTo(H / 2, 6);
  });

  it('is slow: peak extra scale speed stays small', () => {
    const kf = hostCameraKeyframes(beats, 1080, 1);
    let peak = 0;
    for (let f = 1; f <= 60 * 8; f++) peak = Math.max(peak, Math.abs(sampleCamera(kf, f / 60).scale - sampleCamera(kf, (f - 1) / 60).scale) * 60);
    expect(peak).toBeLessThan(0.05); // scale units per second
  });

  it('pans toward the first beat side and does nothing without beats', () => {
    expect(sampleCamera(hostCameraKeyframes([{at: 3, to: 'stunned', side: 'left'}], 1080, 1), 99).x).toBeLessThan(0);
    expect(sampleCamera(hostCameraKeyframes([{at: 3, to: 'stunned'}], 1080, 1), 99).x).toBeGreaterThan(0);
    expect(sampleCamera(hostCameraKeyframes([], 1080, 1), 5)).toEqual({x: 0, y: 0, scale: 1, rotate: 0});
  });
});

describe('host depth: number behind the shoulder', () => {
  const canvases = [
    {name: 'landscape', w: 1920, h: 1080, wide: true},
    {name: 'vertical', w: 1080, h: 1920, wide: false},
  ];
  const sideMargin = HOST_TOKENS.sideMargin; // unit 1 at the 1080 design size

  for (const c of canvases) {
    for (const side of ['right', 'left'] as const) {
      it(`${c.name} / ${side}: box is inside the canvas and ${c.wide ? 'tucks under the shoulder without reaching the head' : 'sits above the head'}`, () => {
        const box = hostBehindBox('cutout', side, c.w, c.h, sideMargin, 1);
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.left + box.width).toBeLessThanOrEqual(c.w);
        expect(box.top).toBeGreaterThanOrEqual(0);
        const boxH = hostBoxHeight('cutout', c.w, c.h, sideMargin);
        const figW = boxH * HOST_TOKENS.cutoutImageAspect;
        const figTop = c.h + HOST_TOKENS.cutoutBleed - boxH;
        const figLeft = side === 'left' ? sideMargin : c.w - sideMargin - figW;
        const bottom = box.top + box.height;
        if (c.wide) {
          expect(box.align).toBe('toward');
          const shoulderY = figTop + HOST_TOKENS.cutoutShoulderTop * boxH;
          // bottom edge dips below the shoulder line by the token amount, so the shoulder does overlap the number
          expect(bottom).toBeCloseTo(shoulderY + HOST_TOKENS.behindOverlapY * boxH, 6);
          // inner end reaches into the shoulder by behindOverlapX but stays short of the head silhouette
          const innerEnd = side === 'right' ? box.left + box.width : box.left;
          const headEdge = side === 'right' ? figLeft + HOST_TOKENS.cutoutHeadInset.right * figW : figLeft + figW - HOST_TOKENS.cutoutHeadInset.left * figW;
          if (side === 'right') expect(innerEnd).toBeLessThan(headEdge);
          else expect(innerEnd).toBeGreaterThan(headEdge);
          const shoulderEdge = side === 'right' ? figLeft + HOST_TOKENS.cutoutShoulderInset.right * figW : figLeft + figW - HOST_TOKENS.cutoutShoulderInset.left * figW;
          expect(Math.abs(innerEnd - shoulderEdge)).toBeCloseTo(HOST_TOKENS.behindOverlapX * figW, 6);
        } else {
          expect(box.align).toBe('center');
          // no overlap: the neck would cover the middle digits, so the number clears the top of the figure box
          expect(bottom).toBeLessThanOrEqual(figTop);
        }
      });
    }
  }

  it('card presentation tucks the number under the card top edge (no silhouette)', () => {
    const boxH = hostBoxHeight('card', 1920, 1080, sideMargin);
    const box = hostBehindBox('card', 'right', 1920, 1080, sideMargin, 1);
    expect(box.top + box.height).toBeCloseTo(1080 - boxH + HOST_TOKENS.behindOverlapY * boxH, 6);
  });

  it('hostBoxHeight matches the figure rule: ratio of canvas height, capped by free width', () => {
    expect(hostBoxHeight('cutout', 1920, 1080, 80)).toBeCloseTo(1080 * HOST_TOKENS.cutoutHeightRatio, 9);
    expect(hostBoxHeight('cutout', 1080, 1920, 80)).toBeCloseTo((1080 - 160) / HOST_TOKENS.cutoutImageAspect, 9);
    expect(hostBoxHeight('card', 1920, 1080, 80)).toBeCloseTo(1080 * HOST_TOKENS.figureHeightRatio, 9);
  });
});
