// Shrinks public/assets/*.glb without changing how they look, and writes the people with smaller textures for weaker devices.
// Run it after any build-*.py script: node tools/assets/pack-models.mjs   Running it twice changes nothing.
// Positions stay 32-bit on purpose: the people and car shaders and merges read them in metres, so they must not be quantized.
import { statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const DIR = 'public/assets', WEBP = { quality: 80, effort: 6 };
/** File ending and the widest texture in it. `src/core/assets.ts` picks one by picture quality. */
const PEOPLE_SIZES = [['', Infinity], ['-mid', 1024], ['-small', 512]];
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

async function shrink(doc, widest) {
  await Promise.all(doc.getRoot().listTextures().map(async (t) => {
    const size = t.getSize(); if (!size || Math.max(...size) <= widest) return;
    t.setImage(new Uint8Array(await sharp(t.getImage()).resize({ width: widest, height: widest, fit: 'inside' }).webp(WEBP).toBuffer())).setMimeType('image/webp');
  }));
}
async function pack(name, ending = '', widest = Infinity) {
  const from = `${DIR}/${name}.glb`, to = `${DIR}/${name}${ending}.glb`, before = statSync(from).size, doc = await io.read(from);
  await shrink(doc, widest);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(to, doc); console.log(`${to}  ${(before / 1e6).toFixed(1)} -> ${(statSync(to).size / 1e6).toFixed(1)} MB`);
}
// The smaller people come first: they are made from the full file, which is rewritten last.
await Promise.all(['people-m', 'people-f'].flatMap((n) => PEOPLE_SIZES.slice(1).map(([ending, widest]) => pack(n, ending, widest))));
await Promise.all(['people-m', 'people-f', 'cars', 'props'].map((n) => pack(n)));
