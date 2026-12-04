// Pure 2x box downsample for the repo's 480-wide visual baselines. No browser or rendering here.
import {PNG} from 'pngjs';

export const halfSizePng = (image) => {
  if (image.width % 2 || image.height % 2) throw new RangeError('Visual baseline source dimensions must be even');
  const result = new PNG({width: image.width / 2, height: image.height / 2});
  for (let y = 0; y < result.height; y++) {
    for (let x = 0; x < result.width; x++) {
      const top = ((y * 2) * image.width + x * 2) * 4;
      const bottom = top + image.width * 4;
      for (let channel = 0; channel < 4; channel++) {
        result.data[(y * result.width + x) * 4 + channel] = Math.round((
          image.data[top + channel] + image.data[top + 4 + channel]
          + image.data[bottom + channel] + image.data[bottom + 4 + channel]
        ) / 4);
      }
    }
  }
  return result;
};
