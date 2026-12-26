import { readdirSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

// The panel can preview existing public raster images only, never original gallery files.
export function publicPictures(root) {
  const base = join(realpathSync(root), 'public');
  const files = new Map();
  function walk(dir, prefix) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const file = join(dir, entry.name);
      const url = prefix + encodeURIComponent(entry.name);
      if (entry.isDirectory()) walk(file, url + '/');
      else if (entry.isFile() && /\.(?:webp|jpe?g|png|avif|gif)$/i.test(entry.name)) files.set(url, file);
    }
  }
  if (statSync(base, { throwIfNoEntry: false })?.isDirectory() && realpathSync(base) === base) walk(base, '/');
  return {
    paths: [...files.keys()],
    async preview(url) {
      const file = files.get(url);
      if (!file || realpathSync(file) !== file) throw Error('图片不存在。');
      return sharp(file).autoOrient().resize(128, 128, { fit: 'cover' }).webp().toBuffer();
    },
  };
}
