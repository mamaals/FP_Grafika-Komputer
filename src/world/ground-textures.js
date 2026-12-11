import * as T from 'three';
import { randomFrom, standard } from './geometry.js';

const TEXTURE_SIZE = 512;

function tileNoise(cells, seed) {
  const values = Float32Array.from({ length: cells * cells }, randomFrom(seed));
  return (u, v) => {
    const x = u * cells;
    const y = v * cells;
    const left = Math.floor(x);
    const top = Math.floor(y);
    const nextX = (left + 1) % cells;
    const nextY = (top + 1) % cells;
    const tx = T.MathUtils.smoothstep(x - left, 0, 1);
    const ty = T.MathUtils.smoothstep(y - top, 0, 1);
    const a = T.MathUtils.lerp(values[top * cells + left], values[top * cells + nextX], tx);
    const b = T.MathUtils.lerp(values[nextY * cells + left], values[nextY * cells + nextX], tx);
    return T.MathUtils.lerp(a, b, ty);
  };
}

function groundMaterial({ repeat, color, relief, sample }) {
  const size = TEXTURE_SIZE;
  const heights = new Float32Array(size * size);
  const albedo = new Uint8Array(heights.length * 4);
  const normals = new Uint8Array(albedo.length);
  const roughness = new Uint8Array(albedo.length);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pixel = y * size + x;
      const { tone, height, rough } = sample((x + 0.5) / size, (y + 0.5) / size);
      heights[pixel] = height;
      albedo.set([color[0] * tone, color[1] * tone, color[2] * tone, 255], pixel * 4);
      const gray = Math.round(rough * 255);
      roughness.set([gray, gray, gray, 255], pixel * 4);
    }
  }

  // Wrap neighboring texels so the relief remains continuous across each repeat.
  for (let y = 0; y < size; y++) {
    const below = ((y + size - 1) % size) * size;
    const above = ((y + 1) % size) * size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const dx = (heights[row + (x + size - 1) % size] - heights[row + (x + 1) % size]) * relief;
      const dy = (heights[below + x] - heights[above + x]) * relief;
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      normals.set([128 + dx * scale, 128 + dy * scale, 128 + scale, 255], (row + x) * 4);
    }
  }

  const map = new T.DataTexture(albedo, size, size);
  const normalMap = new T.DataTexture(normals, size, size);
  const roughnessMap = new T.DataTexture(roughness, size, size);
  map.colorSpace = T.SRGBColorSpace;
  for (const texture of [map, normalMap, roughnessMap]) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(...repeat);
    texture.magFilter = T.LinearFilter;
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
  }
  return standard(0xffffff, { map, normalMap, roughnessMap });
}

export function asphaltMaterial() {
  const chips = tileNoise(148, 24);
  const grains = tileNoise(236, 64);
  const mottling = tileNoise(11, 104);
  return groundMaterial({
    repeat: [36, 3.325],
    color: [65, 65, 64],
    relief: 0.62,
    sample(u, v) {
      const aggregate = T.MathUtils.smoothstep(chips(u, v), 0.42, 0.84);
      const grain = grains(u, v) - 0.5;
      const tone = 0.93 + aggregate * 0.16 + grain * 0.13 + (mottling(u, v) - 0.5) * 0.15;
      return { tone, height: aggregate * 0.42 + grain * 0.22, rough: 0.96 - aggregate * 0.08 + grain * 0.05 };
    },
  });
}

export function sidewalkMaterial() {
  const slabs = 4;
  const slabTones = Float32Array.from({ length: slabs * slabs }, randomFrom(30));
  const stains = tileNoise(22, 50);
  const pores = tileNoise(156, 68);
  return groundMaterial({
    repeat: [33, 1.465],
    color: [169, 159, 144],
    relief: 1.05,
    sample(u, v) {
      const row = Math.floor(v * slabs);
      const staggered = u * slabs + (row % 2) * 0.5;
      const column = Math.floor(staggered);
      const slabU = staggered - column;
      const slabV = v * slabs - row;
      const edge = Math.min(slabU, 1 - slabU, slabV, 1 - slabV);
      const grain = pores(u, v) - 0.5;
      const stain = stains(u, v) - 0.5;
      const joint = T.MathUtils.smoothstep(edge + stain * 0.008, 0.006, 0.027);
      const slabTone = slabTones[row * slabs + column % slabs] - 0.5;
      const face = 1 + slabTone * 0.22 + stain * 0.23 + grain * 0.16;
      return {
        tone: T.MathUtils.lerp(0.57 + grain * 0.12, face, joint),
        height: joint * (0.57 + grain * 0.17),
        rough: 0.97 - joint * (0.07 + stain * 0.08),
      };
    },
  });
}
