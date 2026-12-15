import * as T from 'three';
import { STORE } from '../config.js';
import { beam, box, collisionBox, cylinder, pane, randomFrom, sign, standard } from './geometry.js';
import { addStorefrontSigns, textTexture } from './signage.js';

export const CEILING_FIXTURES = [[0.56, 29], [-3.9, 35], [-6.8, 38]].flatMap(([z, intensity]) =>
  [-3.88, 3.88].map((x) => ({ x, z, intensity })));

function plasterFaces(mat, interiorFace) {
  // BoxGeometry orders its faces +X, -X, +Y, -Y, +Z, -Z.
  const faces = Array(6).fill(mat.exteriorPlaster);
  faces[interiorFace] = mat.plaster;
  return faces;
}

function buildRoof(root, mat) {
  const { width, front, back, wallHeight } = STORE;
  const middle = (front + back) / 2;
  const run = (front - back) / 2 + 0.56;
  const rise = 2.36;
  const slope = Math.atan2(rise, run);
  const length = Math.hypot(run, rise);

  const gable = new T.Shape();
  gable.moveTo(back - 0.35, wallHeight);
  gable.lineTo(middle, wallHeight + rise);
  gable.lineTo(front + 0.35, wallHeight);
  gable.closePath();
  const gableGeometry = new T.ShapeGeometry(gable);
  gableGeometry.rotateY(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const gableMesh = new T.Mesh(gableGeometry, mat.exteriorPlaster);
    gableMesh.position.x = side * width / 2;
    gableMesh.castShadow = true;
    gableMesh.receiveShadow = true;
    root.add(gableMesh);

    const pitch = new T.Group();
    pitch.position.set(0, wallHeight + rise, middle);
    pitch.rotation.x = side * slope;
    root.add(pitch);
    box(pitch, mat.ink, 0, -0.085, side * length / 2, width + 1.02, 0.16, length + 0.13);

    const profile = new T.Shape();
    profile.moveTo(-0.124, 0);
    profile.lineTo(-0.08, 0.014);
    profile.quadraticCurveTo(-0.023, 0.106, 0.045, 0.073);
    profile.quadraticCurveTo(0.082, 0.03, 0.124, 0.022);
    profile.lineTo(0.124, -0.022);
    profile.lineTo(-0.124, -0.022);
    profile.closePath();
    const geometry = new T.ExtrudeGeometry(profile, { depth: 0.405, bevelEnabled: false, curveSegments: 3 });
    geometry.translate(0, 0, -0.2025);
    const columns = Math.ceil((width + 1.02) / 0.24);
    const rows = Math.ceil(length / 0.36);
    const tiles = new T.InstancedMesh(geometry, mat.roof, columns * rows);
    const tile = new T.Object3D();
    const color = new T.Color();
    const random = randomFrom(side + 492);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const index = row * columns + col;
        tile.position.set((col - (columns - 1) / 2) * 0.24 + (row % 2) * 0.042, random() * 0.024, side * ((row + 0.44) * length / rows));
        tile.rotation.y = (random() - 0.5) * 0.046;
        tile.updateMatrix();
        tiles.setMatrixAt(index, tile.matrix);
        color.setHSL(0.038 + random() * 0.034, 0.31 + random() * 0.24, 0.41 + random() * 0.16, T.SRGBColorSpace);
        tiles.setColorAt(index, color);
      }
    }
    tiles.castShadow = true;
    tiles.receiveShadow = true;
    pitch.add(tiles);
    box(pitch, mat.wood, 0, -0.09, side * (length + 0.02), width + 1.19, 0.18, 0.10);
  }
  const ridge = cylinder(root, standard('#8b4e3a'), 0, wallHeight + rise + 0.06, middle, 0.13, 0.13, width + 0.95, 14);
  ridge.rotation.z = Math.PI / 2;
}

function buildGlazing(root, mat, obstacles) {
  const { front, width, entryWidth } = STORE;
  const panelWidth = (width - entryWidth) / 2;
  const frontPlaster = plasterFaces(mat, 5);
  for (const side of [-1, 1]) {
    const center = side * (entryWidth / 2 + panelWidth / 2);
    box(root, frontPlaster, center, 0.29, front, panelWidth, 0.58, 0.26);
    box(root, mat.ink, center, 0.58, front, panelWidth, 0.085, 0.30);
    pane(root, mat.storefrontGlass, center, 1.79, front, panelWidth, 2.42);
    for (let i = 0; i < 4; i++) {
      const x = center + (i / 3 - 0.5) * panelWidth;
      box(root, mat.ink, x, 1.83, front, 0.085, 2.52, 0.10);
    }
    box(root, mat.ink, center, 2.98, front, panelWidth, 0.10, 0.10);
    collisionBox(obstacles, center, front, panelWidth, 0.26);

    // Open leaves frame a wide, unobstructed entrance.
    const leaf = new T.Group();
    leaf.position.set(side * (entryWidth / 2 + 0.04), 0.08, front + 0.03);
    leaf.rotation.y = side * 1.19;
    root.add(leaf);
    const x = side * -0.65;
    pane(leaf, mat.storefrontGlass, x, 1.37, 0, 1.27, 2.62);
    for (const y of [0.06, 2.70]) box(leaf, mat.ink, x, y, 0, 1.32, 0.085, 0.063);
    for (const edge of [0, side * -1.29]) box(leaf, mat.ink, edge, 1.39, 0, 0.065, 2.67, 0.063);
    box(leaf, mat.silver, side * -1.16, 1.30, 0.075, 0.041, 0.30, 0.058);
    collisionBox(obstacles, side * (entryWidth / 2 - 0.23), front + 0.62, 0.35, 1.26, 2.7);
  }
  const doorFrame = box(root, mat.ink, 0, 2.99, front, entryWidth, 0.13, 0.16);
  const threshold = box(root, mat.silver, 0, 0.058, front, entryWidth, 0.06, 0.43);
  const header = box(root, frontPlaster, 0, 3.64, front, width, 1.16, 0.32);
  sign(root, 0.63, 0.21, [2.28, 1.68, front + 0.06], textTexture('BUKA', '', { background: '#214b3e', align: 'center' }));
  return [doorFrame, threshold, header];
}

function buildAwning(root, mat, storefrontTexture) {
  const { width, front, gate } = STORE;
  const depth = gate - front + 0.31;
  const z = front + depth / 2;
  const awning = new T.Group();
  awning.position.set(0, 3.67, z);
  awning.rotation.x = 0.067;
  root.add(awning);

  const sheet = new T.Shape();
  sheet.moveTo(-width / 2 - 0.23, 0);
  const waves = 94;
  const span = width + 0.46;
  for (let i = 0; i <= waves * 4; i++) {
    sheet.lineTo(-span / 2 + i * span / (waves * 4), Math.sin(i * Math.PI / 2) * 0.039);
  }
  sheet.lineTo(span / 2, -0.085);
  sheet.lineTo(-span / 2, -0.085);
  const geometry = new T.ExtrudeGeometry(sheet, { depth, bevelEnabled: false });
  geometry.translate(0, 0, -depth / 2);
  const metal = new T.Mesh(geometry, mat.silver);
  metal.castShadow = true;
  metal.receiveShadow = true;
  awning.add(metal);

  // Trim 0.62 m off the left end of the fascia board so the left concrete pillar sits exposed beside the banner for CCTV DEPAN (zero Z-fighting with the pillar cap).
  const bannerTrimLeft = 0.62;
  const bannerWidth = width + 0.08 - bannerTrimLeft;
  const bannerCenterX = bannerTrimLeft / 2;
  // Span the black awning beam cleanly between the inner faces of both gate pillars so it never clips through them.
  const beamSpan = width - 1.01;
  box(root, mat.ink, 0, 3.49, gate + 0.09, beamSpan, 0.13, 0.18);
  const banner = box(root, mat.navy, bannerCenterX, 2.99, gate + 0.29, bannerWidth, 1.1, 0.07);
  box(root, mat.ink, bannerCenterX, 2.43, gate + 0.29, bannerWidth, 0.047, 0.08);

  for (const x of [-6.55, -4.21, -2.05, 0.18, 2.4, 4.62, 6.6]) {
    beam(root, mat.silver, [x, 3.55, gate + 0.06], [x, 5.18, gate + 0.06], 0.054);
  }
  for (const y of [3.65, 5.18]) box(root, mat.silver, 0, y, gate + 0.06, 13.24, 0.054, 0.057);
  beam(root, mat.silver, [-4.21, 5.17, gate + 0.05], [-2.05, 3.72, gate + 0.05], 0.043);
  box(root, mat.white, 2.43, 4.43, gate + 0.15, 8.14, 1.46, 0.064);
  addStorefrontSigns(root, { width, gate }, storefrontTexture);

  for (const x of [-0.7, 5.38]) {
    beam(root, mat.ink, [x, 5.02, gate + 0.13], [x, 5.52, gate + 0.78], 0.058);
    box(root, mat.ink, x, 5.48, gate + 0.78, 0.25, 0.12, 0.17);
    box(root, mat.light, x, 5.41, gate + 0.79, 0.18, 0.027, 0.11, false);
  }
  return [metal, banner];
}

function buildGate(root, mat, obstacles) {
  const { width, gate } = STORE;
  for (const side of [-1, 1]) {
    const pillarX = side * (width / 2 - 0.24);
    box(root, mat.exteriorPlaster, pillarX, 1.745, gate, 0.53, 3.50, 0.58);
    box(root, mat.concrete, pillarX, 0.18, gate, 0.68, 0.34, 0.71);
    box(root, mat.white, pillarX, 2.49, gate, 0.62, 0.15, 0.65);
    const inner = 1.65;
    const outer = Math.abs(pillarX) - 0.28;
    const span = outer - inner;
    const xCenter = side * (inner + outer) / 2;
    collisionBox(obstacles, xCenter, gate, span + 0.58, 0.24, 1.9);

    for (let segment = 0; segment < 4; segment++) {
      const x = side * (inner + span * (segment + 0.5) / 4);
      box(root, mat.ink, x, 0.32, gate, span / 4 - 0.048, 0.55, 0.074);
      box(root, mat.silver, x, 0.60, gate - 0.004, span / 4 - 0.045, 0.025, 0.082);
    }
    for (const y of [0.066, 0.59, 1.68]) box(root, mat.ink, xCenter, y, gate, span, 0.069, 0.081);
    for (let i = 0; i <= 20; i++) {
      const x = side * (inner + span * i / 20);
      const thick = i % 5 === 0;
      box(root, mat.ink, x, 1.03, gate, thick ? 0.071 : 0.028, thick ? 1.94 : 1.64, 0.045);
      if (i % 2 === 0) {
        const diamond = box(root, mat.white, x, 1.09, gate + 0.045, 0.13, 0.13, 0.023);
        diamond.rotation.z = Math.PI / 4;
        box(root, mat.ink, x, 1.09, gate + 0.06, 0.036, 0.095, 0.019);
      }
      const spear = box(root, mat.silver, x, thick ? 2.03 : 1.88, gate, 0.075, 0.075, 0.025);
      spear.rotation.z = Math.PI / 4;
    }
  }
  box(root, mat.apron, 0, -0.008, 4.67, 13.72, 0.10, 3.43);
  box(root, mat.concrete, 0, 0.008, gate + 0.08, 3.24, 0.09, 0.55);
}

export function buildStore(root, mat, obstacles, storefrontTexture) {
  const { width, front, back, wallHeight } = STORE;
  const depth = front - back;
  const middle = (front + back) / 2;
  const floor = box(root, mat.tile, 0, -0.016, middle, width, 0.16, depth);
  box(root, plasterFaces(mat, 4), 0, wallHeight / 2, back, width, wallHeight, 0.25);
  collisionBox(obstacles, 0, back, width, 0.25);
  for (const side of [-1, 1]) {
    const x = side * width / 2;
    box(root, plasterFaces(mat, side < 0 ? 0 : 1), x, wallHeight / 2, middle, 0.25, wallHeight, depth);
    box(root, mat.wood, x - side * 0.13, 0.13, middle, 0.036, 0.18, depth);
    box(root, mat.wood, x - side * 0.13, wallHeight - 0.21, middle, 0.032, 0.085, depth);
    collisionBox(obstacles, x, middle, 0.25, depth);
  }
  box(root, mat.wood, 0, 0.13, back + 0.13, width, 0.18, 0.043);
  const ceiling = box(root, mat.ceiling, 0, wallHeight - 0.075, middle, width, 0.15, depth);

  for (const { x, z } of CEILING_FIXTURES) {
    box(root, mat.silver, x, 3.95, z, 2.60, 0.10, 0.20);
    box(root, mat.light, x, 3.89, z, 2.50, 0.045, 0.14, false);
  }
  buildRoof(root, mat);
  const glazing = buildGlazing(root, mat, obstacles);
  const awning = buildAwning(root, mat, storefrontTexture);
  buildGate(root, mat, obstacles);
  return [floor, ceiling, ...glazing, ...awning].map((surface) => new T.Box3().setFromObject(surface));
}
