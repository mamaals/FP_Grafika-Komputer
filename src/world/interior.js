import * as T from 'three';
import { DISPLAY_PRODUCTS, PRODUCTS } from '../products.js';
import { createCameraModel } from './cameras.js';
import { beam, box, canvasTexture, collisionBox, cylinder, mesh, pane, sign, standard } from './geometry.js';
import { paintCamera, textTexture } from './signage.js';
import { buildSurveillance } from './surveillance.js';

const extraProductIds = new Set(['ezviz-h1c', 'ezviz-h3c-color', 'hikvision-ds-2cd1121g0-i']);
const showroomProducts = [...DISPLAY_PRODUCTS, ...PRODUCTS.filter(({ id }) => extraProductIds.has(id))];
const sideCabinetDepth = 0.72;
const backCabinetDepth = 0.86;
const cabinetTopOverhang = 0.04;
const cabinetShadowGeometry = new T.PlaneGeometry(1, 1);
cabinetShadowGeometry.rotateX(-Math.PI / 2);

const positionFor = (root, x, z, rotation) => {
  const group = new T.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotation;
  root.add(group);
  return group;
};

function packagingTexture(product) {
  return canvasTexture(320, 210, (ctx, w, h) => {
    ctx.fillStyle = '#f1f0e9';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = product.color;
    ctx.beginPath();
    ctx.moveTo(w * 0.72, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.46, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#283941';
    ctx.font = 'bold 33px Arial';
    ctx.fillText(product.brand, 16, 46);
    ctx.font = 'bold 20px Arial';
    ctx.fillText(product.name, 16, 76);
    paintCamera(ctx, 111, 71, 114, '#455c67');
    ctx.fillStyle = product.color;
    ctx.fillRect(16, 166, 51, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px Arial';
    ctx.fillText(product.megapixels, 22, 184);
  });
}

function saleBox(root, product, texture, x, y, z, width, height, depth) {
  box(root, standard(product.color, { roughness: 0.87 }), x, y, z, width, height, depth);
  sign(root, width, height, [x, y, z + depth / 2 + 0.001], texture);
}

function cabinet(root, mat, inventory, maps, x, z, rotation, width, depth, top = 1.11) {
  const furniture = positionFor(root, x, z, rotation);
  const shadow = mesh(furniture, cabinetShadowGeometry, mat.cabinetShadow, 0, 0.065, 0, false);
  shadow.scale.set(width + 0.52, 1, depth + 0.48);
  box(furniture, mat.ink, 0, 0.13, 0, width, 0.17, depth);
  pane(furniture, mat.cabinetGlass, 0, 0.644, depth / 2, width, 0.91);
  for (const side of [-1, 1]) pane(furniture, mat.cabinetGlass, side * width / 2, 0.644, 0, depth, 0.91, side * Math.PI / 2);
  box(furniture, mat.cabinetLiner, 0, 0.631, -depth / 2, width, 0.91, 0.028);
  for (const y of [0.214, 0.59, top - 0.05]) {
    box(furniture, mat.cabinetLiner, 0, y, 0, width, 0.03, depth);
    box(furniture, mat.cabinetMetal, 0, y, depth / 2, width + 0.025, 0.041, 0.037);
    if (y > 0.9) {
      box(furniture, mat.cabinetTop, 0, y + 0.035, 0, width + 0.07, 0.065, depth + cabinetTopOverhang * 2);
    }
  }
  for (const barX of [-width / 2, 0, width / 2]) {
    for (const barZ of [-depth / 2, depth / 2]) {
      box(furniture, mat.cabinetMetal, barX, 0.621, barZ, 0.036, 1.015, 0.04);
    }
  }

  if (!inventory.length) return;
  for (const y of [0.36, 0.753]) {
    const colCount = Math.max(1, Math.floor(width / 0.42));
    for (let i = 0; i < colCount; i++) {
      const product = inventory[(i + (y > 0.5 ? 2 : 0)) % inventory.length];
      saleBox(furniture, product, maps.get(product.id), (i - (colCount - 1) / 2) * (width / colCount), y, 0.10, 0.33, 0.243, 0.205);
    }
  }
}

function markerTexture() {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#162b3a';
    ctx.strokeStyle = '#f5f2e9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(43, 43, 42, 42, 4);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(54, 64);
    ctx.lineTo(74, 64);
    ctx.moveTo(64, 54);
    ctx.lineTo(64, 74);
    ctx.stroke();
  });
}

function productStand(root, mat, product, layout, marker) {
  const { x, z, rotation, height, depth } = layout;
  const display = positionFor(root, x, z, rotation);
  const label = textTexture(product.name, product.brand, { background: '#1c3441' });

  box(display, mat.ink, 0, height + 0.027, 0.06, 0.88, 0.054, 0.60);
  box(display, mat.cabinetMetal, 0, height + 0.029, 0.38, 0.80, 0.064, 0.022);
  const nameplate = new T.Group();
  nameplate.position.set(0, height + 0.087, depth / 2 + 0.019);
  nameplate.rotation.x = -0.28;
  display.add(nameplate);
  box(nameplate, mat.ink, 0, 0, 0, 0.69, 0.147, 0.024, false);
  sign(nameplate, 0.67, 0.13, [0, 0, 0.013], label);
  const model = createCameraModel(product);
  model.position.set(0, height + 0.057, 0.044);
  model.scale.setScalar(1.16);
  display.add(model);
  display.updateWorldMatrix(true, true);

  const bounds = new T.Box3().setFromObject(model);
  const center = bounds.getCenter(new T.Vector3());
  const size = bounds.getSize(new T.Vector3());
  const target = new T.Mesh(new T.BoxGeometry(Math.max(0.56, size.x + 0.18), size.y + 0.23, Math.max(0.48, size.z + 0.18)),
    new T.MeshBasicMaterial({ visible: false }));
  target.position.copy(center);
  target.userData.product = product;
  root.add(target);

  const icon = new T.Sprite(new T.SpriteMaterial({ map: marker, transparent: true, depthWrite: false, toneMapped: false }));
  icon.position.set(center.x, bounds.max.y + 0.14, center.z);
  icon.scale.setScalar(0.32);
  icon.userData.product = product;
  root.add(icon);

  const view = new T.Vector3(Math.sin(rotation), 0, Math.cos(rotation)).multiplyScalar(1.72);
  return {
    product, target, icon, center,
    viewPosition: [x + view.x, 0, z + view.z],
    viewYaw: Math.atan2(view.x, view.z),
  };
}

function workbench(root, mat, obstacles) {
  const steel = standard('#30383a', { metalness: 0.36, roughness: 0.58 });
  const x = -5.04;
  const z = -6.94;
  box(root, mat.wood, x, 0.94, z, 2.33, 0.13, 0.87);
  for (const dx of [-1.05, 1.05]) {
    for (const dz of [-0.35, 0.35]) box(root, steel, x + dx, 0.47, z + dz, 0.075, 0.88, 0.071);
  }
  collisionBox(obstacles, x, z, 2.33, 0.90, 1.03);
  box(root, mat.ink, x + 0.19, 1.09, z + 0.09, 0.62, 0.17, 0.39);
  box(root, mat.silver, x + 0.19, 1.09, z + 0.294, 0.57, 0.066, 0.018);
  for (const dx of [-0.13, -0.077, -0.024]) box(root, mat.light, x + dx + 0.24, 1.092, z + 0.308, 0.015, 0.011, 0.014, false);
  beam(root, mat.ink, [x + 0.18, 1.62, -8.15], [x + 0.18, 1.15, -8.21], 0.017);
  box(root, mat.silver, x + 0.34, 1.10, -8.15, 0.24, 0.13, 0.052);
  const seatX = x + 0.38;
  cylinder(root, steel, seatX, 0.35, z + 0.94, 0.06, 0.07, 0.49);
  box(root, mat.ink, seatX, 0.59, z + 0.94, 0.56, 0.12, 0.55);
  box(root, mat.ink, seatX, 0.91, z + 1.19, 0.53, 0.59, 0.075);
  collisionBox(obstacles, seatX, z + 1.02, 0.56, 0.61, 1.21);

  const doorX = 5.61;
  box(root, mat.wood, doorX, 1.38, -8.246, 1.25, 2.63, 0.128);
  for (const y of [0.66, 1.90]) {
    box(root, standard('#805c44'), doorX, y, -8.174, 0.92, 0.86, 0.034);
    box(root, mat.wood, doorX, y, -8.154, 0.85, 0.79, 0.016);
  }
  box(root, mat.silver, doorX - 0.43, 1.32, -8.141, 0.145, 0.042, 0.108);
  return buildSurveillance(root, mat, x + 0.24, 2.13, -8.136);
}

export function buildInterior(staticRoot, productsRoot, mat, obstacles) {
  const displays = [];
  const maps = new Map(showroomProducts.map((product) => [product.id, packagingTexture(product)]));
  const marker = markerTexture();
  const indoor = showroomProducts.filter((product) => product.category === 'Indoor');
  const outdoor = showroomProducts.filter((product) => product.category === 'Outdoor');
  for (const side of [-1, 1]) {
    const x = side * 5.67;
    const rotation = -side * Math.PI / 2;
    const stock = (side < 0 ? indoor : outdoor).slice(0, 3);
    const originalStock = stock.filter((product) => !extraProductIds.has(product.id));
    for (const [i, product] of stock.entries()) {
      const z = 1.33 - i * 2.09;
      const inventory = extraProductIds.has(product.id) ? stock : originalStock;
      cabinet(staticRoot, mat, inventory, maps, x, z, rotation, 1.84, sideCabinetDepth);
      collisionBox(obstacles, x, z, 0.84, 1.90, 1.16);
      displays.push(productStand(productsRoot, mat, product, { x, z, rotation, height: 1.11, depth: sideCabinetDepth }, marker));
    }
    const wallSign = positionFor(staticRoot, side * 6.64, -0.82, rotation);
    sign(wallSign, 4.84, 0.63, [0, 2.45, 0.015],
      textTexture(side < 0 ? 'KAMERA INDOOR' : 'KAMERA OUTDOOR', side < 0 ? 'Pan-tilt  /  Wi-Fi' : 'Pan-tilt  /  Tahan cuaca'));
  }

  const z = -6.81;
  const backProducts = [...indoor.slice(3), ...outdoor.slice(3)];
  const originalBackStock = backProducts.filter((product) => !extraProductIds.has(product.id));
  const backPositions = [0.45, -1.52, 2.42];
  for (const [i, x] of backPositions.entries()) {
    const product = backProducts[i];
    if (!product) break;
    const inventory = extraProductIds.has(product.id) ? backProducts : originalBackStock;
    cabinet(staticRoot, mat, inventory, maps, x, z, 0, 1.79, backCabinetDepth);
    collisionBox(obstacles, x, z, 1.87, 0.94, 1.16);
    displays.push(productStand(productsRoot, mat, product, { x, z, rotation: 0, height: 1.11, depth: backCabinetDepth }, marker));
  }
  box(staticRoot, mat.navy, 0.45, 3.02, -8.232, 6.91, 0.88, 0.05);
  sign(staticRoot, 6.88, 0.85, [0.45, 3.02, -8.201], textTexture('PRO-VISION CCTV', 'KAMERA DEMO', { align: 'center' }));

  const rug = standard('#263539', { roughness: 1 });
  box(staticRoot, rug, 0, 0.072, 2.32, 2.90, 0.015, 0.97, false);
  for (let i = 0; i < 16; i++) box(staticRoot, mat.blue, 0, 0.081, 1.896 + i * 0.055, 2.79, 0.009, 0.011, false);
  const surveillance = workbench(staticRoot, mat, obstacles);
  return { displays, surveillance };
}
