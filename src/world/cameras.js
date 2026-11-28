import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { beam, box, cylinder, mesh, standard } from './geometry.js';

const body = standard('#eeeae0', { roughness: 0.29, metalness: 0.10 });
const dark = standard('#1f282b', { roughness: 0.30, metalness: 0.20 });
const gasket = standard('#494d4e', { roughness: 0.63 });
const trim = standard('#aeb8bb', { roughness: 0.36, metalness: 0.58 });
const optic = new T.MeshPhysicalMaterial({ color: '#101d28', roughness: 0.13, metalness: 0.21, clearcoat: 1, clearcoatRoughness: 0.08 });
const ring = standard('#315267', { roughness: 0.19, metalness: 0.64 });
const glint = standard('#4d92ac', { emissive: '#153342', emissiveIntensity: 0.44, roughness: 0.18 });
const led = standard('#d4c185', { metalness: 0.24, roughness: 0.4 });
const domeCover = new T.MeshPhysicalMaterial({
  color: '#9baeb2', transparent: true, opacity: 0.23, roughness: 0.09, metalness: 0.25, clearcoat: 1, depthWrite: false,
});

function rounded(root, mat, x, y, z, w, h, d, radius = 0.04) {
  return mesh(root, new RoundedBoxGeometry(w, h, d, 2, radius), mat, x, y, z);
}

function frontDisk(root, mat, x, y, z, radius, depth, segments = 28) {
  const disk = cylinder(root, mat, x, y, z, radius, radius, depth, segments);
  disk.rotation.x = Math.PI / 2;
  return disk;
}

function sphere(root, mat, x, y, z, sx, sy, sz, shadow = true) {
  const item = mesh(root, new T.SphereGeometry(1, 24, 16), mat, x, y, z, shadow);
  item.scale.set(sx, sy, sz);
  return item;
}

function lens(root, x, y, z, radius, lamp = false) {
  frontDisk(root, trim, x, y, z, radius, 0.026);
  frontDisk(root, dark, x, y, z + 0.015, radius * 0.88, 0.024);
  frontDisk(root, ring, x, y, z + 0.029, radius * 0.71, 0.013);
  sphere(root, optic, x, y, z + 0.038, radius * 0.59, radius * 0.59, radius * 0.18, false);
  sphere(root, glint, x - radius * 0.15, y + radius * 0.15, z + radius * 0.12 + 0.041, radius * 0.17, radius * 0.075, radius * 0.019, false);
  if (lamp) frontDisk(root, led, x + radius * 1.49, y - radius * 0.29, z - 0.005, radius * 0.31, 0.016, 12);
}

function bullet(root, warmLight) {
  cylinder(root, body, 0, 0.028, -0.26, 0.151, 0.179, 0.06);
  beam(root, trim, [0, 0.06, -0.26], [0, 0.29, -0.12], 0.067);
  sphere(root, dark, 0, 0.28, -0.16, 0.073, 0.072, 0.074);
  rounded(root, body, 0, 0.356, 0.077, 0.31, 0.26, 0.53, 0.07);
  rounded(root, body, 0, 0.474, 0.132, 0.33, 0.052, 0.54, 0.023);
  rounded(root, gasket, 0, 0.352, 0.344, 0.274, 0.221, 0.034, 0.038);
  lens(root, -0.024, 0.364, 0.366, 0.087, warmLight);
  if (!warmLight) frontDisk(root, dark, 0.089, 0.34, 0.362, 0.027, 0.013);
  for (const x of [-0.10, 0.10]) frontDisk(root, trim, x, 0.42, 0.364, 0.012, 0.009, 8);
}

function dome(root) {
  cylinder(root, body, 0, 0.052, 0, 0.228, 0.25, 0.10, 32);
  cylinder(root, trim, 0, 0.10, 0, 0.214, 0.232, 0.031, 32);
  sphere(root, dark, 0, 0.129, 0, 0.177, 0.091, 0.177);
  const housing = new T.Group();
  housing.position.set(0, 0.145, 0.094);
  housing.rotation.x = -0.26;
  root.add(housing);
  sphere(housing, gasket, 0, 0, 0, 0.132, 0.103, 0.087);
  lens(housing, 0, 0, 0.076, 0.074);
  mesh(root, new T.SphereGeometry(0.218, 32, 17, 0, Math.PI * 2, 0, Math.PI / 2), domeCover, 0, 0.113, 0, false);
}

function turret(root) {
  cylinder(root, body, 0, 0.056, 0, 0.223, 0.25, 0.11, 32);
  cylinder(root, body, 0, 0.164, 0, 0.192, 0.225, 0.135, 32);
  sphere(root, body, 0, 0.225, 0, 0.196, 0.157, 0.196);
  const face = new T.Group();
  face.position.set(0, 0.235, 0.157);
  face.rotation.x = -0.31;
  root.add(face);
  frontDisk(face, gasket, 0, 0, 0, 0.143, 0.054, 32);
  frontDisk(face, dark, 0, 0, 0.03, 0.128, 0.013, 32);
  lens(face, -0.040, 0.010, 0.045, 0.071, true);
}

function indoor(root, compact) {
  cylinder(root, body, 0, 0.025, -0.03, 0.138, 0.153, 0.05);
  if (compact) {
    rounded(root, body, 0, 0.121, -0.065, 0.082, 0.19, 0.081);
    rounded(root, body, 0, 0.28, 0, 0.247, 0.285, 0.128, 0.060);
    rounded(root, dark, 0, 0.28, 0.064, 0.177, 0.212, 0.033, 0.052);
    lens(root, 0, 0.292, 0.088, 0.066);
  } else {
    sphere(root, body, 0, 0.141, 0, 0.156, 0.116, 0.150);
    sphere(root, dark, 0, 0.228, 0, 0.135, 0.092, 0.134);
    sphere(root, body, 0, 0.292, 0, 0.155, 0.148, 0.148);
    rounded(root, dark, 0, 0.29, 0.120, 0.121, 0.174, 0.038, 0.042);
    lens(root, 0, 0.31, 0.148, 0.056);
  }
  frontDisk(root, glint, 0, 0.19, compact ? 0.081 : 0.141, 0.010, 0.012, 10);
}

function ptz(root, wifi) {
  cylinder(root, body, 0, 0.028, -0.06, 0.16, 0.18, 0.056, 24);
  beam(root, trim, [0, 0.06, -0.14], [0, 0.62, -0.14], 0.042);
  box(root, body, 0, 0.62, -0.087, 0.13, 0.07, 0.22);
  cylinder(root, body, 0, 0.57, 0.021, 0.183, 0.204, 0.149, 30);
  cylinder(root, trim, 0, 0.508, 0.025, 0.207, 0.207, 0.033, 30);
  sphere(root, body, 0, 0.442, 0.026, 0.197, 0.113, 0.183);
  sphere(root, dark, 0, 0.374, 0.037, 0.166, 0.142, 0.171);
  rounded(root, gasket, 0, 0.376, 0.181, 0.252, 0.208, 0.052, 0.035);
  lens(root, 0, 0.385, 0.212, 0.085);
  for (const x of [-0.099, 0.099]) frontDisk(root, wifi ? led : ring, x, 0.322, 0.216, 0.026, 0.02, 12);
  if (wifi) {
    for (const side of [-1, 1]) {
      beam(root, body, [side * 0.13, 0.5, -0.057], [side * 0.252, 0.74, -0.082], 0.043);
    }
  }
}

export function createCameraModel(product) {
  const root = new T.Group();
  switch (product.model) {
    case 'bullet': bullet(root, product.category === 'Analog'); break;
    case 'dome': dome(root); break;
    case 'turret': turret(root); break;
    case 'indoor': indoor(root, false); break;
    case 'compact': indoor(root, true); break;
    case 'ptzWifi': ptz(root, true); break;
    case 'ptz': ptz(root, false); break;
  }
  return root;
}
