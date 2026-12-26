// Writes public/assets/tex/<name>-r.webp: shade in red, roughness in green, and height in blue, where the scans keep a metalness that no street here has.
// Called by pack-textures.sh with pairs of Poly Haven folder and game name.
import sharp from 'sharp';

const plane = (file, channel) => sharp(file).extractChannel(channel).raw().toBuffer({ resolveWithObject: true });
async function pack(folder, name) {
  const src = `assets-src/polyhaven/${folder}`, [shade, rough] = await Promise.all([plane(`${src}/arm.jpg`, 0), plane(`${src}/arm.jpg`, 1)]), { width, height } = shade.info, raw = { width, height, channels: 1 };
  const relief = await sharp(`${src}/Displacement.jpg`).resize(width, height, { fit: 'fill' }).greyscale().normalise({ lower: 2, upper: 98 }).raw().toBuffer({ resolveWithObject: true });
  const step = relief.info.channels, one = Buffer.from(Uint8Array.from({ length: width * height }, (_, i) => relief.data[i * step])), packed = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) { packed[i * 3] = shade.data[i]; packed[i * 3 + 1] = rough.data[i]; packed[i * 3 + 2] = one[i]; }
  const out = await sharp(packed, { raw: { ...raw, channels: 3 } }).webp({ quality: 82, smartSubsample: true, effort: 6 }).toFile(`public/assets/tex/${name}-r.webp`);
  console.log(name, Math.round(out.size / 1024), 'KB');
}
const args = process.argv.slice(2);
await Promise.all(args.flatMap((folder, i) => (i % 2 ? [] : [pack(folder, args[i + 1])])));
