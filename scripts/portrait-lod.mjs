import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs';
await MeshoptSimplifier.ready;
const file = fs.readFileSync('public/assets/people/portrait.bin');
const data = new Float32Array(file.buffer, file.byteOffset + 8, file.readUInt32LE(0) * 8);
const idx = new Uint16Array(file.buffer, file.byteOffset + 8 + data.length * 4, file.readUInt32LE(4));
const [reduced, err] = MeshoptSimplifier.simplify(new Uint32Array(idx), data, 8, 1152, 0.05, ['Prune']);
console.log(reduced.length / 3, err);
fs.writeFileSync('public/assets/people/mid.idx', new Uint16Array(reduced));
