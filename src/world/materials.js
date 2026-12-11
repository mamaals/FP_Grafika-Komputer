import * as T from 'three';
import { COLORS } from '../config.js';
import { canvasTexture, randomFrom, standard } from './geometry.js';
import { reflectFixturesOnFloor, showroomReflection } from './reflections.js';

function repeatingTexture(width, height, repeatX, repeatY, draw, colorSpace = T.SRGBColorSpace) {
  const map = canvasTexture(width, height, draw);
  map.colorSpace = colorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  return map;
}

function speckle(ctx, w, h, seed, count, size, alpha) {
  const random = randomFrom(seed);
  for (let i = 0; i < count; i++) {
    const shade = random() > 0.53 ? 255 : 0;
    ctx.globalAlpha = random() * alpha;
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(random() * w, random() * h, 0.65 + random() * size, 0.65 + random() * size);
  }
  ctx.globalAlpha = 1;
}

function mottled(ctx, w, h, seed, count, minRadius, maxRadius, opacity) {
  const random = randomFrom(seed);
  for (let i = 0; i < count; i++) {
    const x = random() * w;
    const y = random() * h;
    const radius = minRadius + (maxRadius - minRadius) * random();
    const shade = random() < 0.5 ? '32,25,20' : '255,242,218';
    const alpha = opacity * random();
    const offsetsX = [0];
    const offsetsY = [0];
    if (x < radius) offsetsX.push(w);
    if (x + radius > w) offsetsX.push(-w);
    if (y < radius) offsetsY.push(h);
    if (y + radius > h) offsetsY.push(-h);
    for (const dx of offsetsX) {
      for (const dy of offsetsY) {
        const cx = x + dx;
        const cy = y + dy;
        const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        gradient.addColorStop(0, `rgba(${shade},${alpha})`);
        gradient.addColorStop(1, `rgba(${shade},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      }
    }
  }
}

function surface(color, repeatX, repeatY, seed, {
  patina = 0.13, grain = 0.14, roughness = 0.86, bump = 0, size = 256,
} = {}) {
  const map = repeatingTexture(size, size, repeatX, repeatY, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    mottled(ctx, w, h, seed, 75, size / 40, size / 5, patina);
    speckle(ctx, w, h, seed + 40, size * 23, 1.9, grain);
  });
  const material = standard(0xffffff, { map, roughness });
  if (bump) {
    material.bumpMap = repeatingTexture(size, size, repeatX, repeatY, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      speckle(ctx, w, h, seed + 40, size * 23, 1.9, 0.42);
    }, T.NoColorSpace);
    material.bumpScale = bump;
  }
  return material;
}

function ceramic(environment, fixtures) {
  const size = 768;
  const cell = size / 4;
  const repeatX = 6;
  const repeatY = 5;
  const map = repeatingTexture(size, size, repeatX, repeatY, (ctx, w, h) => {
    const random = randomFrom(522);
    const colors = ['#90634a', '#9b6c4f', '#9f7358', '#96694e', '#a47454', '#986c50'];
    ctx.fillStyle = '#827265';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 4; column++) {
        const x = column * cell;
        const y = row * cell;
        ctx.fillStyle = colors[Math.floor(random() * colors.length)];
        ctx.fillRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
        ctx.strokeStyle = 'rgba(245,221,188,.30)';
        ctx.strokeRect(x + 2.5, y + 2.5, cell - 5, cell - 5);
      }
    }
    mottled(ctx, w, h, 14, 420, 4, 48, 0.085);
    speckle(ctx, w, h, 75, 24000, 1.4, 0.11);
  });
  const bumpMap = repeatingTexture(size, size, repeatX, repeatY, (ctx, w, h) => {
    ctx.fillStyle = '#535353';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 4; column++) {
        const x = column * cell;
        const y = row * cell;
        ctx.fillStyle = '#9a9a9a';
        ctx.fillRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
        ctx.fillStyle = '#c4c4c4';
        ctx.fillRect(x + 3.5, y + 3.5, cell - 7, cell - 7);
      }
    }
  }, T.NoColorSpace);
  const material = new T.MeshPhysicalMaterial({
    map, bumpMap, bumpScale: 0.016, roughness: 0.38, envMap: environment, envMapIntensity: 0.62,
    clearcoat: 0.55, clearcoatRoughness: 0.24,
  });
  reflectFixturesOnFloor(material, fixtures);
  return material;
}

function paving(color, repeatX, repeatY, seed, { pavingSlabs = false } = {}) {
  const map = repeatingTexture(768, 384, repeatX, repeatY, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    mottled(ctx, w, h, seed, 105, 10, 95, 0.16);
    speckle(ctx, w, h, seed + 20, 22000, 2.1, 0.19);

    // Slab seams are part of the texture so the walkway stays flat.
    ctx.strokeStyle = 'rgba(59,54,46,.48)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const x of [0, w / 2, w]) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    if (pavingSlabs) {
      for (const y of [0, h / 2, h]) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(246,232,206,.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 + 2, 0);
    ctx.lineTo(w / 2 + 2, h);
    ctx.stroke();
  });
  return standard(0xffffff, { map, roughness: 0.94 });
}

function wornPaint() {
  const map = canvasTexture(512, 32, (ctx, w, h) => {
    ctx.fillStyle = '#bc9647';
    ctx.fillRect(1, 1, w - 2, h - 2);
    speckle(ctx, w, h, 182, 900, 2.6, 0.25);
    const random = randomFrom(282);
    for (let i = 0; i < 190; i++) {
      ctx.clearRect(random() * w, random() * h, 1 + random() * 5, 1 + random() * 2);
    }
  });
  return standard(0xffffff, {
    map, alphaTest: 0.35, roughness: 0.98, polygonOffset: true, polygonOffsetFactor: -1,
  });
}

function exteriorReflection() {
  const map = canvasTexture(256, 128, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#82aada');
    gradient.addColorStop(0.47, '#c4d5e5');
    gradient.addColorStop(0.55, '#716e60');
    gradient.addColorStop(1, '#4f4c48');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    mottled(ctx, w, h, 67, 34, 3, 18, 0.24);
  });
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

function clearGlass(environment, opacity, roughness) {
  const glass = new T.MeshPhysicalMaterial({
    color: '#b6cad0',
    envMap: environment,
    envMapIntensity: 1.1,
    opacity,
    transparent: true,
    roughness,
    ior: 1.5,
    depthWrite: false,
    side: T.DoubleSide,
  });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float grazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      diffuseColor.a += 0.28 * pow(grazing, 2.5);
      #include <opaque_fragment>`,
    );
  };
  return glass;
}

function cabinetContactShadow() {
  const map = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(255,255,255,.036)';
    for (let inset = 2; inset <= 28; inset += 2) {
      ctx.beginPath();
      ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, 14);
      ctx.fill();
    }
  });
  return new T.MeshBasicMaterial({
    map,
    color: '#32271e',
    opacity: 0.84,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
}

export function createMaterials(fixtures) {
  const showroom = showroomReflection(fixtures);
  const outdoors = exteriorReflection();
  const ceiling = surface('#d5d0c6', 3, 3, 23, { patina: 0.035, grain: 0.033 });
  ceiling.emissive.set('#a7a096');
  ceiling.emissiveIntensity = 0.40;
  return {
    plaster: surface('#dbd3c1', 3, 1.3, 31, { patina: 0.075, grain: 0.06, bump: 0.006 }),
    ceiling,
    concrete: surface('#a19c8d', 7, 2, 46, { patina: 0.17, grain: 0.22 }),
    apron: paving('#aaa18f', 3, 1, 92),
    sidewalk: paving('#b3ab99', 13, 1, 30, { pavingSlabs: true }),
    asphalt: surface('#414242', 28, 2.7, 24, { size: 640, patina: 0.047, grain: 0.14, roughness: 0.98, bump: 0.011 }),
    roadPaint: wornPaint(),
    terrain: surface('#80895b', 25, 16, 62, { patina: 0.30 }),
    soil: surface('#776649', 4, 4, 92, { patina: 0.24 }),
    tile: ceramic(showroom, fixtures),
    wood: surface('#946749', 4, 1, 118, { roughness: 0.61 }),
    roof: surface('#ded1c1', 2.4, 2.4, 83, { patina: 0.35, grain: 0.24, bump: 0.012 }),
    ink: standard(COLORS.ink, { metalness: 0.33, roughness: 0.66 }),
    silver: standard(COLORS.silver, { metalness: 0.45, roughness: 0.43, envMap: outdoors, envMapIntensity: 0.46 }),
    cabinetMetal: standard('#afb4b6', { metalness: 0.78, roughness: 0.29, envMap: showroom, envMapIntensity: 0.82 }),
    cabinetTop: standard('#222d49', { roughness: 0.35, envMap: showroom, envMapIntensity: 0.48 }),
    cabinetLiner: standard('#7c8586', { roughness: 0.72 }),
    cabinetShadow: cabinetContactShadow(),
    navy: standard(COLORS.navy, { roughness: 0.55 }),
    blue: standard(COLORS.blue, { roughness: 0.57 }),
    white: standard('#ece6d9'),
    cabinetGlass: clearGlass(showroom, 0.115, 0.15),
    storefrontGlass: clearGlass(outdoors, 0.155, 0.16),
    light: new T.MeshStandardMaterial({ color: '#fff9f0', emissive: '#fff6e9', emissiveIntensity: 2.3, roughness: 0.42 }),
  };
}
