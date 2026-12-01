import { readdir, readFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const outputDir = path.join(publicDir, 'optimized');
const contentDir = path.join(root, 'content');
const files = [
  path.join(contentDir, 'profile.json'),
  ...(await readdir(path.join(contentDir, 'projects')))
    .filter((name) => name.endsWith('.md'))
    .map((name) => path.join(contentDir, 'projects', name)),
];
const referencedImages = new Set();
const imagePath = /(?:^|[\s"':])(\/(?:uploads|images)\/[^\r\n"'<>]+)/g;

for (const file of files) {
  const contents = await readFile(file, 'utf8');
  for (const match of contents.matchAll(imagePath)) {
    const src = match[1].trim().replace(/[,;]+$/, '');
    if (/\.(?:avif|jpe?g|png|webp)$/i.test(src)) {
      const source = path.resolve(publicDir, src.slice(1));
      const relative = path.relative(publicDir, source);
      if (relative === '..' || relative.startsWith(`..${path.sep}`)) {
        throw new Error(`Image reference escapes the public directory: ${src}`);
      }
      referencedImages.add(source);
    }
  }
}

await rm(outputDir, { recursive: true, force: true });

for (const source of referencedImages) {
  const relative = path.relative(publicDir, source);
  const directory = path.join(outputDir, path.dirname(relative));
  const name = path.basename(relative, path.extname(relative));
  await mkdir(directory, { recursive: true });

  for (const width of [480, 960]) {
    await sharp(source)
      .rotate()
      .resize({ width })
      .webp({ quality: 82, effort: 5 })
      .toFile(path.join(directory, `${name}-${width}.webp`));
  }
}

console.log(`Optimized ${referencedImages.size} referenced images.`);
