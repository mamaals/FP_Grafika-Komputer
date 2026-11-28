import * as T from 'three';
import { COLORS } from '../config.js';
import { canvasTexture, randomFrom, standard } from './geometry.js';

function speckle(ctx, w, h, seed, count, size, alpha = 0.13) {
  const random = randomFrom(seed);
  for (let i = 0; i < count; i++) {
    const white = random() > 0.53;
    ctx.fillStyle = `rgba(${white ? '255,250,234' : '30,23,20'},${random() * alpha})`;
    ctx.fillRect(random() * w, random() * h, 0.7 + random() * size, 0.5 + random() * size);
  }
}

function mottled(ctx, w, h, see, amplitude) {
  const random = randomFrom(see);
  for (let i = 0; i < 85; i++) {
    const x = random() * w;
    const y = random() * h;
    const r = 8 + 60 * random();
    const shade = random() < 0.5 ? '39,32,23' : '255,245,220';
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, `rgba(${shade},${amplitude * random()})`);
    gradient.addColorStop(1, `rgba(${shade},0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function surface(color, repeatX, repeatY, seed, { tile = false, roughness = 0.86, patina = 0.16 } = {}) {
  const map = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    mottled(ctx, w, h, seed, patina);
    speckle(ctx, w, h, seed + 40, 5200, 2.4, patina);
    if (tile) {
      ctx.strokeStyle = '#766854';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,245,211,.26)';
      ctx.lineWidth = 2;
      ctx.strokeRect(2.5, 2.5, w - 5, h - 5);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  return standard(0xffffff, { map, roughness });
}

export function createMaterials() {
  return {
    plaster: surface(COLORS.ivory, 3, 2, 31),
    ceiling: surface('#ded5be', 3, 3, 23),
    concrete: surface('#a5a092', 9, 3, 46, { patina: 0.20 }),
    sidewalk: surface('#b8b2a2', 24, 4, 31, { tile: true, patina: 0.20 }),
    asphalt: surface('#4b5153', 26, 8, 24, { patina: 0.25 }),
    terrain: surface('#80895b', 25, 16, 62, { patina: 0.30 }),
    soil: surface('#776649', 4, 4, 92, { patina: 0.24 }),
    tile: surface('#c79e77', 24, 20, 32, { tile: true, roughness: 0.58, patina: 0.12 }),
    wood: surface('#946749', 4, 1, 118, { roughness: 0.61 }),
    roof: surface('#ffffff', 1, 1, 83, { patina: 0.30 }),
    ink: standard(COLORS.ink, { metalness: 0.45, roughness: 0.69 }),
    silver: standard(COLORS.silver, { metalness: 0.53, roughness: 0.37 }),
    navy: standard(COLORS.navy, { roughness: 0.55 }),
    blue: standard(COLORS.blue, { roughness: 0.57 }),
    white: standard('#ece6d9'),
    glass: new T.MeshPhysicalMaterial({ color: COLORS.glass, opacity: 0.16, transparent: true, roughness: 0.21, metalness: 0.16, depthWrite: false, side: T.DoubleSide }),
    light: new T.MeshStandardMaterial({ color: '#fff3db', emissive: '#fff0c9', emissiveIntensity: 1.35, roughness: 0.42 }),
  };
}
