// Run from the repository root. See _tools/photos.md.
const fs = require('node:fs/promises');
const sharp = require('sharp');

async function generate(name) {
  if (!/^[a-z0-9-]+$/.test(name || '')) throw Error('Expected a photo name, e.g. matt-bennett');
  const base = 'assets/images/' + name;
  const photo = sharp(base + '.jpg').autoOrient();
  const { width, height } = (await photo.metadata()).autoOrient;
  const widths = [...new Set([420, 540, 720, 900, 1086, 1440].map(w => Math.min(w, width)))];
  for (const w of widths) {
    const out = base + '-' + w + '.webp';
    const info = await photo.clone().resize(w).keepIccProfile()
      .webp({ quality: 82, effort: 6 }).toFile(out);
    console.log(out, info.size);
  }
  await fs.mkdir('_data/photos', { recursive: true });
  await fs.writeFile('_data/photos/' + name + '.json',
    JSON.stringify({ width, height, widths }, null, 2) + '\n');
}
generate(process.argv[2]).catch(error => { console.error(error); process.exitCode = 1; });
