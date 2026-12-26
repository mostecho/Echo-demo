// 把 assets/gallery-originals 里的原图优化成 public/photos 下的三档 WebP，并维护 src/data/photos.json 清单。
//   node scripts/optimize-images.mjs
// 原图目录在 public/ 之外；此脚本不发布原图，也不扫描 public/img 中的正文等公开资源。
// 清单里的 title / artist / album / desc 可以手改，重新运行不会覆盖已有条目的这些字段。
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC = fileURLToPath(new URL('../assets/gallery-originals/', import.meta.url));
const OUT = fileURLToPath(new URL('../public/photos/', import.meta.url));
const MANIFEST = fileURLToPath(new URL('../src/data/photos.json', import.meta.url));
const SIZES = { sm: 520, md: 1280, lg: 2400 };

export async function optimizeImages({ sourceDir = SRC, outputDir = OUT, manifest = MANIFEST } = {}) {
  if (!fs.existsSync(sourceDir)) {
    fs.mkdirSync(sourceDir, { recursive: true });
    console.log(`已创建原图目录 ${sourceDir}，放入图片后再运行 node scripts/optimize-images.mjs。`);
    return;
  }
  fs.mkdirSync(outputDir, { recursive: true });
  const old = fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest, 'utf8')) : [];
  const byFile = new Map(old.map((p) => [p.file, p]));
  const used = new Set(old.map((p) => p.id));

  const slugOf = (name) => {
    const base = name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 44) || 'img';
    let s = base, n = 2;
    while (used.has(s)) s = `${base}-${n++}`;
    used.add(s);
    return s;
  };

  const titleCase = (s) => s.replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/'[A-Z]/g, (match) => match.toLowerCase());
  function describe(file) {
    const base = file.replace(/\.[^.]+$/, '');
    let m = base.match(/^(.*)_by_neytirix_[a-z0-9]+$/i);
    if (m) {
      let t = m[1].replace(/_+/g, ' ').trim().replace(/(\w+) (s|t|ll|re|ve|d)\b/g, "$1'$2");
      return { title: titleCase(t), artist: 'neytirix', album: '插画' };
    }
    m = base.match(/^wallhaven-(\w+)$/i);
    if (m) return { title: `Wallhaven ${m[1]}`, artist: 'Wallhaven', album: '壁纸' };
    if (/^(FlowersBlooming|Wallpaper_|StellarBlade|ElfElysia)/i.test(base)) return { title: titleCase(base.replace(/[_-]+/g, ' ').replace(/\d{6,}.*$/, '').trim()), artist: '游戏与系统壁纸', album: '壁纸' };
    m = base.match(/^Weixin Image_(\d{4})(\d{2})(\d{2})/);
    if (m) return { title: `${m[1]}.${m[2]}.${m[3]}`, artist: '随手存', album: '随手存' };
    return { title: '收藏', artist: '收藏', album: '收藏' };
  }

  const files = fs.readdirSync(sourceDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(jpe?g|png|webp|gif)$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort();
  // Existing sites own gallery.ts. Keep producing lg unless the resolver opts in.
  const resolver = path.join(path.dirname(manifest), 'gallery.ts');
  const reuse = !fs.existsSync(resolver) || fs.readFileSync(resolver, 'utf8').includes('echo:reuse-md-for-small-images');
  const out = [];
  let untitled = 0;
  for (const file of files) {
    const prev = byFile.get(file);
    const id = prev?.id ?? slugOf(file);
    const input = path.join(sourceDir, file);
    const source = fs.readFileSync(input);
    const meta = await sharp(source).metadata();
    const { width: w, height: h } = meta.autoOrient;
    const sourceHash = createHash('sha256').update(source).digest('hex');
    const output = (size) => path.join(outputDir, `${id}-${size}.webp`);
    // md and lg use identical quality and never upscale. Small originals need only md.
    const sizes = Object.entries(SIZES).filter(([key]) => !reuse || key !== 'lg' || w > SIZES.md);
    const stale = prev?.sourceHash !== sourceHash || sizes.some(([key]) => !fs.existsSync(output(key)));
    let color = prev?.color;
    if (stale) {
      for (const [k, px] of sizes) {
        const width = Math.min(px, w);
        const temporary = `${output(k)}.${process.pid}.tmp`;
        await sharp(source).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: k === 'sm' ? 74 : 80, effort: 4 }).toFile(temporary);
        fs.renameSync(temporary, output(k));
      }
      const { dominant } = await sharp(source).resize(48, 48, { fit: 'inside' }).removeAlpha().stats();
      color = '#' + [dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, '0')).join('');
      console.log('optimized', file, `${w}x${h}`);
    }
    const d = describe(file);
    if (d.title === '收藏') d.title = `收藏 ${String(++untitled).padStart(2, '0')}`;
    out.push({ id, file, w, h, color, sourceHash, title: prev?.title ?? d.title, artist: prev?.artist ?? d.artist, album: prev?.album ?? d.album, desc: prev?.desc ?? '' });
  }
  fs.mkdirSync(path.dirname(manifest), { recursive: true });
  const temporaryManifest = `${manifest}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryManifest, JSON.stringify(out, null, 2) + '\n');
  fs.renameSync(temporaryManifest, manifest);
  console.log('done', out.length, 'photos');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  optimizeImages().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
