import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { box, canvasTexture, cylinder, mesh, standard } from './geometry.js';

const shell = standard('#f0efeb', { roughness: 0.31 });
const seam = standard('#b4b9ba', { roughness: 0.58 });
const black = standard('#171a1b', { roughness: 0.39 });
const bezel = standard('#32383b', { roughness: 0.28 });
const metal = standard('#656d72', { roughness: 0.32, metalness: 0.52 });
const optic = new T.MeshPhysicalMaterial({
  color: '#142334', roughness: 0.14, metalness: 0.30, clearcoat: 1, clearcoatRoughness: 0.07,
});
const glint = standard('#6699af', { emissive: '#334c69', emissiveIntensity: 0.31, roughness: 0.24 });
const emitter = standard('#e1c882', { roughness: 0.34 });
const red = standard('#953d47', { roughness: 0.31 });
const blue = standard('#366082', { roughness: 0.31 });
const indicator = standard('#3c946d', { emissive: '#11492f', roughness: 0.54 });
const labels = new Map();

function lathe(root, material, profile) {
  return mesh(root, new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 48), material);
}

function rounded(root, material, x, y, z, width, height, depth, corner) {
  return mesh(root, new RoundedBoxGeometry(width, height, depth, 3, corner), material, x, y, z);
}

function ellipsoid(root, material, x, y, z, rx, ry, rz) {
  const item = mesh(root, new T.SphereGeometry(1, 36, 24), material, x, y, z);
  item.scale.set(rx, ry, rz);
  return item;
}

function disk(root, material, x, y, z, radius, depth) {
  const item = cylinder(root, material, x, y, z, radius, radius, depth, 28);
  item.rotation.x = Math.PI / 2;
  return item;
}

function at(root, name, x, y, z) {
  const part = new T.Group();
  part.name = name;
  part.position.set(x, y, z);
  root.add(part);
  return part;
}

function lens(root, x, y, z, radius) {
  const assembly = at(root, 'Lensa', x, y, z);
  disk(assembly, black, 0, 0, 0, radius, 0.02);
  disk(assembly, bezel, 0, 0, 0.013, radius * 0.82, 0.013);
  disk(assembly, metal, 0, 0, 0.021, radius * 0.61, 0.009);
  ellipsoid(assembly, optic, 0, 0, 0.025, radius * 0.54, radius * 0.54, radius * 0.18);
  ellipsoid(assembly, glint, -radius * 0.12, radius * 0.14, 0.027 + radius * 0.17, radius * 0.13, radius * 0.07, 0.002);
}

function lamp(root, material, x, y, z, radius) {
  disk(root, bezel, x, y, z, radius * 1.22, 0.014);
  ellipsoid(root, material, x, y, z + 0.008, radius, radius, 0.008);
}

function logo(root, text, x, y, z, width) {
  if (!labels.has(text)) {
    const map = canvasTexture(256, 80, (ctx, w, h) => {
      ctx.font = '600 51px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#71777a';
      ctx.fillText(text, w / 2, h / 2, w - 12);
    });
    labels.set(text, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  }
  return mesh(root, new T.PlaneGeometry(width, width * 80 / 256), labels.get(text), x, y, z, false);
}

function rearPorts(root, y, z, usbC = false) {
  rounded(root, seam, 0, y, z, 0.26, 0.102, 0.018, 0.023);
  box(root, black, -0.062, y, z - 0.014, 0.103, 0.064, 0.015);
  rounded(root, black, 0.073, y - 0.003, z - 0.016, usbC ? 0.056 : 0.043, 0.023, 0.014, 0.008);
}

function ezvizIndoor(root, pro) {
  lathe(root, shell, [[0, 0], [0.275, 0], [0.315, 0.014], [0.349, 0.041],
    [0.366, 0.10], [0.374, 0.205], [0.370, 0.235], [0.349, 0.265],
    [0.290, 0.332], [0.252, 0.353], [0, 0.353]]);
  lathe(root, seam, [[0.372, 0.202], [0.375, 0.204], [0.375, 0.208], [0.373, 0.210]]);
  ellipsoid(root, shell, 0, 0.663, 0, 0.372, 0.349, 0.357);
  ellipsoid(root, bezel, 0, 0.698, 0.294, pro ? 0.249 : 0.251, 0.269, 0.080);
  ellipsoid(root, black, 0, 0.698, 0.306, 0.230, 0.251, 0.073);
  lens(root, 0, pro ? 0.662 : 0.682, 0.374, pro ? 0.085 : 0.096);
  lamp(root, pro ? emitter : optic, 0, pro ? 0.774 : 0.798, 0.373, pro ? 0.021 : 0.014);
  lamp(root, optic, 0, 0.551, 0.359, 0.013);
  for (const side of [-1, 1]) {
    const pivot = disk(root, shell, side * 0.360, 0.658, -0.011, 0.094, 0.019);
    pivot.rotation.set(0, 0, Math.PI / 2);
  }
  if (pro) {
    const button = at(root, 'Tombol panggil', 0, 0.273, 0.342);
    button.rotation.x = -0.58;
    disk(button, seam, 0, 0, 0, 0.038, 0.011);
    disk(button, shell, 0, 0, 0.006, 0.023, 0.010);
  }
  logo(root, 'EZVIZ', 0, 0.123, 0.374, 0.154);
  rearPorts(root, 0.099, -0.363, pro);
}

function rangerFace(root, rows) {
  const columns = 20;
  const vertices = [];
  const indices = [];
  for (const [r, y, spread] of rows) {
    for (let col = 0; col <= columns; col++) {
      const angle = (col / columns * 2 - 1) * spread;
      vertices.push((r + 0.007) * Math.sin(angle), y, (r + 0.007) * Math.cos(angle));
    }
  }
  for (let row = 0; row < rows.length - 1; row++) {
    for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mesh(root, geometry, black);
}

function ranger(root) {
  lathe(root, shell, [[0, 0], [0.264, 0], [0.309, 0.021], [0.332, 0.065],
    [0.354, 0.174], [0.364, 0.293], [0.363, 0.398], [0, 0.398]]);
  lathe(root, seam, [[0.361, 0.396], [0.362, 0.405]]);
  const face = [[0.356, 0.514, 0.06], [0.352, 0.531, 0.23], [0.349, 0.554, 0.37],
    [0.342, 0.589, 0.48], [0.323, 0.664, 0.53], [0.293, 0.756, 0.57],
    [0.256, 0.840, 0.64], [0.211, 0.901, 0.74], [0.159, 0.953, 0.88],
    [0.093, 0.984, 1.04], [0.036, 0.997, 1.30]];
  lathe(root, shell, [[0, 0.405], [0.363, 0.405], [0.362, 0.455], ...face.map(([r, y]) => [r, y]), [0, 1]]);
  rangerFace(root, face);
  lens(root, 0, 0.667, 0.329, 0.088);
  lamp(root, indicator, 0, 0.853, 0.249, 0.009);
  logo(root, 'imou', 0, 0.285, 0.365, 0.15);
  rounded(root, black, 0, 0.061, -0.332, 0.052, 0.025, 0.017, 0.009);
}

function wallBracket(root, high, back, width) {
  rounded(root, shell, 0, high - 0.091, back - 0.057, width, 0.194, 0.038, 0.013);
  rounded(root, shell, 0, high, back + 0.101, width, 0.060, 0.335, 0.022);
  rounded(root, seam, 0, high - 0.032, back - 0.007, width * 0.81, 0.030, 0.094, 0.010);
  for (const side of [-1, 1]) {
    for (const y of [high - 0.07, high - 0.14]) disk(root, seam, side * width * 0.36, y, back - 0.036, 0.018, 0.007);
  }
}

function h8c(root) {
  wallBracket(root, 0.974, -0.490, 0.428);
  lathe(root, shell, [[0, 0.805], [0.239, 0.805], [0.266, 0.842], [0.265, 0.933], [0, 0.933]]);
  lathe(root, shell, [[0, 0.556], [0.314, 0.556], [0.331, 0.563],
    [0.335, 0.842], [0.326, 0.859], [0, 0.859]]);
  lathe(root, seam, [[0.333, 0.550], [0.334, 0.557]]);
  lathe(root, shell, [[0, 0.092], [0.114, 0.100], [0.211, 0.122], [0.264, 0.168], [0.312, 0.241],
    [0.330, 0.333], [0.333, 0.549], [0, 0.549]]);
  const front = at(root, 'Panel lensa', 0, 0.252, 0.305);
  front.rotation.x = 0.17;
  ellipsoid(front, black, 0, 0, 0, 0.194, 0.178, 0.083);
  lens(front, 0, 0.025, 0.081, 0.096);
  for (const side of [-1, 1]) {
    lamp(front, optic, side * 0.105, 0.080, 0.055, 0.024);
    lamp(front, emitter, side * 0.099, -0.090, 0.055, 0.029);
  }
  logo(root, 'EZVIZ', 0, 0.703, 0.336, 0.122);
}

function cruiser(root) {
  wallBracket(root, 0.898, -0.433, 0.432);
  lathe(root, shell, [[0, 0.398], [0.286, 0.398], [0.299, 0.411], [0.290, 0.467],
    [0.279, 0.639], [0.257, 0.690], [0.225, 0.715], [0.206, 0.754],
    [0, 0.754]]);
  lathe(root, black, [[0, 0.150], [0.165, 0.158], [0.230, 0.187],
    [0.266, 0.256], [0.283, 0.397], [0, 0.397]]);
  ellipsoid(root, bezel, 0, 0.263, 0.226, 0.198, 0.170, 0.111);
  const front = at(root, 'Penerang dan lensa', 0, 0.258, 0.277);
  front.rotation.x = 0.15;
  ellipsoid(front, black, 0, 0, 0, 0.182, 0.151, 0.071);
  lens(front, 0, 0.024, 0.069, 0.088);
  lamp(front, red, -0.125, 0.017, 0.052, 0.021);
  lamp(front, blue, 0.125, 0.017, 0.052, 0.021);
  for (const x of [-0.092, -0.032, 0.032, 0.092]) {
    lamp(front, emitter, x, -0.099 + Math.abs(x) * 0.20, 0.055, 0.021);
  }
  for (const side of [-1, 1]) {
    const hinge = at(root, 'Antena', side * 0.266, 0.554, -0.239);
    hinge.rotation.z = -side * 0.059;
    ellipsoid(hinge, seam, 0, 0, 0, 0.033, 0.036, 0.034);
    rounded(hinge, shell, 0, 0.251, 0, 0.037, 0.511, 0.050, 0.018);
  }
  logo(root, 'imou', 0, 0.510, 0.292, 0.127);
}

function hilook(root) {
  lathe(root, shell, [[0, 0.587], [0.438, 0.587], [0.469, 0.609], [0.487, 0.672],
    [0.492, 0.860], [0.475, 0.904], [0, 0.904]]);
  lathe(root, seam, [[0.489, 0.756], [0.494, 0.761], [0.492, 0.765]]);
  ellipsoid(root, shell, 0, 0.453, -0.032, 0.422, 0.394, 0.372);
  const face = at(root, 'Panel optik turret', 0, 0.342, 0.292);
  face.rotation.x = 0.32;
  disk(face, bezel, 0, 0, 0, 0.275, 0.050);
  disk(face, black, 0, 0, 0.026, 0.252, 0.012);
  lens(face, 0, 0, 0.034, 0.139);
  for (const side of [-1, 1]) lamp(face, optic, side * 0.148, 0.106, 0.035, 0.027);
  logo(root, 'HiLook', 0.280, 0.674, 0.414, 0.119).rotation.y = 0.52;
}

function h1c(root) {
  lathe(root, shell, [[0, 0], [0.275, 0], [0.297, 0.020], [0.267, 0.048],
    [0.165, 0.102], [0.109, 0.153], [0.090, 0.215], [0, 0.215]]);
  cylinder(root, shell, 0, 0.300, 0, 0.052, 0.056, 0.222);
  rounded(root, shell, 0, 0.690, 0, 0.575, 0.605, 0.215, 0.092);
  rounded(root, black, 0, 0.690, 0.034, 0.538, 0.569, 0.157, 0.075);
  lens(root, 0, 0.773, 0.114, 0.115);
  logo(root, 'EZVIZ', 0, 0.592, 0.114, 0.176);
  for (const side of [-1, 1]) disk(root, bezel, side * 0.169, 0.505, 0.113, 0.011, 0.006);
}

function h3cColor(root) {
  const body = at(root, 'Bodi bullet', 0, 0.260, 0);
  body.rotation.x = Math.PI / 2;
  lathe(body, shell, [[0, -0.435], [0.245, -0.435], [0.250, -0.413],
    [0.250, -0.365], [0.156, -0.361], [0.135, -0.293], [0.107, -0.222],
    [0.051, -0.199], [0.051, -0.131], [0.076, -0.130], [0.082, -0.095],
    [0.153, -0.054], [0.224, 0.004], [0.247, 0.061], [0.255, 0.150],
    [0.252, 0.387], [0.232, 0.423], [0, 0.423]]);
  disk(root, blue, 0, 0.260, 0.151, 0.256, 0.007);
  disk(root, black, 0, 0.260, 0.426, 0.213, 0.018);
  lens(root, 0, 0.275, 0.438, 0.113);
  for (const side of [-1, 1]) lamp(root, emitter, side * 0.091, 0.146, 0.437, 0.026);
  logo(root, 'EZVIZ', 0.254, 0.286, 0.255, 0.119).rotation.y = Math.PI / 2;
}

const domeCover = new T.MeshPhysicalMaterial({
  color: '#879aa5', roughness: 0.15, transparent: true, opacity: 0.35, depthWrite: false,
});

function hikvisionDome(root) {
  lathe(root, shell, [[0, 0.463], [0.325, 0.463], [0.394, 0.477], [0.456, 0.505],
    [0.491, 0.548], [0.493, 0.790], [0.486, 0.831], [0.450, 0.858], [0, 0.858]]);
  ellipsoid(root, black, 0, 0.460, 0, 0.320, 0.153, 0.320);
  ellipsoid(root, bezel, 0, 0.337, 0.033, 0.192, 0.193, 0.230);
  lens(root, 0, 0.308, 0.257, 0.125);
  const cover = new T.SphereGeometry(0.372, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  mesh(root, cover, domeCover, 0, 0.473, 0, false);
  logo(root, 'HIKVISION', 0, 0.676, 0.495, 0.222);
}

const builders = {
  'ezviz-c6n': (root) => ezvizIndoor(root, false),
  'imou-ranger-2-3mp': ranger,
  'ezviz-h6c-3mp': (root) => ezvizIndoor(root, true),
  'hilook-thc-t120-pc': hilook,
  'ezviz-h8c-4mp': h8c,
  'imou-cruiser-sc-3mp': cruiser,
  'ezviz-h1c': h1c,
  'ezviz-h3c-color': h3cColor,
  'hikvision-ds-2cd1121g0-i': hikvisionDome,
};

const catalogModelDimensions = {
  'ezviz-h1c': { width: 53.89, depth: 53.89, height: 90.3 },
  'ezviz-h3c-color': { width: 72, depth: 157, height: 72 },
  'hikvision-ds-2cd1121g0-i': { width: 110.8, depth: 110.8, height: 85.2 },
};

export function createCameraModel(product) {
  const root = new T.Group();
  root.name = product.brand + ' ' + product.name;
  const model = new T.Group();
  builders[product.id](model);
  // The showroom displays the cameras enlarged while keeping their relative dimensions.
  const sceneUnitsPerMillimeter = 0.0038;
  const bounds = new T.Box3().setFromObject(model);
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  const { width, height, depth } = product.dimensions ?? catalogModelDimensions[product.id];
  model.scale.set(width / size.x, height / size.y, depth / size.z).multiplyScalar(sceneUnitsPerMillimeter);
  model.position.set(-center.x * model.scale.x, -bounds.min.y * model.scale.y, -center.z * model.scale.z);
  root.add(model);
  return root;
}
