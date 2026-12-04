import {describe, expect, it} from 'vitest';
import {PNG} from 'pngjs';
import {halfSizePng} from '../../scripts/kit_visual_image.mjs';

describe('visual baseline downsample', () => {
  it('averages each independent 2x2 block without mutating the source', () => {
    const image = new PNG({width: 4, height: 2});
    for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) {
      const i = (y * 4 + x) * 4;
      image.data.set([x * 40, y * 80, 100, 255], i);
    }
    const before = Buffer.from(image.data);
    const result = halfSizePng(image);
    expect([result.width, result.height]).toEqual([2, 1]);
    expect([...result.data]).toEqual([20, 40, 100, 255, 100, 40, 100, 255]);
    expect(image.data).toEqual(before);
  });

  it('is deterministic', () => {
    const image = new PNG({width: 2, height: 2});
    image.data.fill(80);
    expect([...halfSizePng(image).data]).toEqual([...halfSizePng(image).data]);
  });

  it('rejects dimensions that cannot be halved exactly', () => {
    expect(() => halfSizePng(new PNG({width: 3, height: 2}))).toThrow(/even/);
    expect(() => halfSizePng(new PNG({width: 2, height: 3}))).toThrow(/even/);
  });
});
