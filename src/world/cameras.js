import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { box, canvasTexture, cylinder, mesh, standard } from './geometry.js';

const shell = standard('#f0efeb', { roughness: 0.31 });
const seam = standard('#b4b9ba', { roughness: 0.58 });
const black = standard('#171a1b', { roughness: 0.39 });
const bezel = standard('#32383b', { roughness: 0.28 });
const metal = standard('#656d72', { roughness: 0.32, metalness: 0.52 });
const diffuser = standard('#d8dde0', { roughness: 0.22, emissive: '#6e767b', emissiveIntensity: 0.14 });
const optic = new T.MeshPhysicalMaterial({
  color: '#142334', roughness: 0.14, metalness: 0.30, clearcoat: 1, clearcoatRoughness: 0.07,
});
const glint = standard('#6699af', { emissive: '#334c69', emissiveIntensity: 0.31, roughness: 0.24 });
const emitter = standard('#e1c882', { roughness: 0.34 });
const red = standard('#953d47', { roughness: 0.31 });
const blue = standard('#366082', { roughness: 0.31 });
const colorVuMagenta = standard('#d13866', { roughness: 0.35 });
const colorVuYellow = standard('#e5b832', { roughness: 0.35 });
const colorVuCyan = standard('#2398cc', { roughness: 0.35 });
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
      ctx.fillStyle = '#5c6367';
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

function twinAntennas(root, spreadX, y, z, height = 0.511, tilt = 0.06, downward = false) {
  for (const side of [-1, 1]) {
    const hinge = at(root, 'Antena', side * spreadX, y, z);
    hinge.rotation.z = downward ? 0 : -side * tilt;
    ellipsoid(hinge, seam, 0, 0, 0, 0.032, 0.034, 0.032);
    const offsetY = downward ? -height * 0.48 : height * 0.49;
    rounded(hinge, shell, 0, offsetY, 0, 0.036, height, 0.048, 0.017);
  }
}

function ribbedWallMount(root, y, z) {
  const mount = at(root, 'Dudukan dinding', 0, y, z);
  disk(mount, shell, 0, 0, -0.03, 0.22, 0.042);
  for (const angle of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) {
    disk(mount, seam, Math.cos(angle) * 0.155, Math.sin(angle) * 0.155, -0.008, 0.022, 0.012);
  }
  // Ribbed locking collar
  disk(mount, shell, 0, 0, 0.035, 0.115, 0.065);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    rounded(mount, shell, Math.cos(angle) * 0.115, Math.sin(angle) * 0.115, 0.035, 0.045, 0.045, 0.055, 0.012);
  }
  const stem = cylinder(mount, shell, 0, 0, 0.125, 0.062, 0.072, 0.14, 24);
  stem.rotation.x = Math.PI / 2;
}

function bottomPedestalMount(root, y, z) {
  const mount = at(root, 'Dudukan bawah', 0, y, z);
  // Horizontal arm back from camera + hinge with twin screws
  const backArm = cylinder(mount, shell, 0, 0.18, 0.04, 0.06, 0.062, 0.16, 20);
  backArm.rotation.x = Math.PI / 2;
  rounded(mount, shell, 0, 0.18, -0.04, 0.13, 0.12, 0.14, 0.03);
  for (const dz of [-0.065, -0.01]) {
    const screw = disk(mount, metal, 0.068, 0.18, dz, 0.018, 0.012);
    screw.rotation.set(0, Math.PI / 2, 0);
  }
  // Vertical neck & circular base plate
  cylinder(mount, shell, 0, 0.09, -0.04, 0.058, 0.068, 0.14, 24);
  cylinder(mount, seam, 0, 0.052, -0.04, 0.088, 0.088, 0.022, 28);
  cylinder(mount, shell, 0, 0.015, -0.04, 0.20, 0.21, 0.038, 32);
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

// Photo-faithful EZVIZ H8c 4G: sleek tall white capsule, no external antennas, black recessed lower sphere
function ezvizH8c4g(root) {
  wallBracket(root, 0.97, -0.45, 0.42);
  lathe(root, shell, [[0, 0.84], [0.338, 0.84], [0.342, 0.94], [0.330, 0.96], [0, 0.96]]);
  lathe(root, seam, [[0.338, 0.834], [0.342, 0.842]]);
  lathe(root, shell, [[0, 0.22], [0.24, 0.22], [0.30, 0.28], [0.336, 0.44], [0.342, 0.832], [0, 0.832]]);
  // Lower black recessed pan-tilt ball
  ellipsoid(root, black, 0, 0.245, 0.04, 0.245, 0.235, 0.255);
  const front = at(root, 'Panel lensa 4G', 0, 0.245, 0.275);
  front.rotation.x = 0.12;
  lens(front, 0, 0.02, 0.025, 0.092);
  for (const side of [-1, 1]) {
    lamp(front, optic, side * 0.102, 0.075, 0.015, 0.022);
    lamp(front, emitter, side * 0.098, -0.085, 0.015, 0.026);
  }
  logo(root, 'EZVIZ', 0, 0.69, 0.345, 0.145);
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
  twinAntennas(root, 0.266, 0.554, -0.239, 0.511);
  logo(root, 'imou', 0, 0.510, 0.292, 0.127);
}

// Photo-faithful EZVIZ H9c Dual: horizontal pill visor on top, downward side antennas, black lower arch with 4 corner lamps
function ezvizDualLens(root) {
  wallBracket(root, 0.99, -0.46, 0.44);
  // Top cylindrical fixed-lens section
  lathe(root, shell, [[0, 0.64], [0.352, 0.64], [0.355, 0.93], [0.340, 0.96], [0, 0.96]]);
  lathe(root, seam, [[0.350, 0.632], [0.354, 0.640]]);
  // Pill-shaped black horizontal visor on upper section
  const upperFront = at(root, 'Lensa atas tetap', 0, 0.785, 0.338);
  rounded(upperFront, black, 0, 0, 0, 0.46, 0.165, 0.065, 0.075);
  lens(upperFront, 0, 0, 0.032, 0.068);
  for (const side of [-1, 1]) lamp(upperFront, bezel, side * 0.145, 0, 0.032, 0.026);
  // Lower white outer shell cradling black pan-tilt ball
  lathe(root, shell, [[0, 0.14], [0.22, 0.15], [0.30, 0.22], [0.345, 0.36], [0.352, 0.63], [0, 0.63]]);
  logo(root, 'EZVIZ', 0, 0.555, 0.355, 0.145);
  // Recessed black arch & lower pan-tilt sphere with 4 corner emitters
  ellipsoid(root, black, 0, 0.245, 0.145, 0.225, 0.238, 0.215);
  const lowerFront = at(root, 'Lensa bawah pan-tilt', 0, 0.255, 0.350);
  lowerFront.rotation.x = 0.08;
  lens(lowerFront, 0, 0, 0.012, 0.088);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      lamp(lowerFront, sy < 0 ? emitter : bezel, sx * 0.092, sy * 0.095, 0.008, 0.024);
    }
  }
  // Downward-pointing side antennas (signature H9c Dual silhouette)
  twinAntennas(root, 0.392, 0.80, -0.02, 0.48, 0, true);
}

// Photo-faithful Imou Cruiser Dual 2: white boxy top with black 4-LED upper module, black lower PT dome, upward antennas
function cruiserDual(root) {
  wallBracket(root, 0.96, -0.44, 0.46);
  // White boxy-rounded upper body
  rounded(root, shell, 0, 0.67, 0.02, 0.62, 0.42, 0.56, 0.085);
  lathe(root, seam, [[0.305, 0.455], [0.308, 0.465]]);
  // Black rectangular upper fixed-lens pod with 2x2 warm-light LEDs flanking the lens
  const upperPod = at(root, 'Lensa atas tetap', 0, 0.72, 0.30);
  rounded(upperPod, black, 0, 0, 0, 0.38, 0.22, 0.075, 0.042);
  lens(upperPod, 0, 0, 0.036, 0.074);
  for (const sx of [-1, 1]) {
    for (const sy of [-0.038, 0.038]) {
      lamp(upperPod, emitter, sx * 0.125, sy, 0.036, 0.019);
    }
  }
  logo(root, 'imou', 0, 0.525, 0.304, 0.14);
  // Matte black lower motorized pan-tilt hemisphere
  lathe(root, black, [[0, 0.105], [0.165, 0.118], [0.245, 0.162],
    [0.292, 0.255], [0.304, 0.455], [0, 0.455]]);
  const lowerFront = at(root, 'Lensa bawah pan-tilt', 0, 0.265, 0.285);
  lowerFront.rotation.x = 0.14;
  ellipsoid(lowerFront, bezel, 0, 0, -0.015, 0.188, 0.168, 0.068);
  lens(lowerFront, 0, 0.015, 0.048, 0.086);
  lamp(lowerFront, red, -0.122, 0.015, 0.038, 0.020);
  lamp(lowerFront, blue, 0.122, 0.015, 0.038, 0.020);
  for (const x of [-0.082, -0.028, 0.028, 0.082]) {
    lamp(lowerFront, emitter, x, -0.095 + Math.abs(x) * 0.22, 0.042, 0.021);
  }
  twinAntennas(root, 0.335, 0.74, -0.06, 0.56, 0.18, false);
}

// Photo-faithful Turret cameras (Classic HiLook round face, Hikvision/HiLook rectangular window, ColorVu stripe, Dahua notch)
function turretCamera(root, brandLabel = 'HiLook', { rectWindow = false, diffuserBar = false, colorVu = false, dahuaNotch = false } = {}) {
  lathe(root, shell, [[0, 0.587], [0.438, 0.587], [0.469, 0.609], [0.487, 0.672],
    [0.492, 0.860], [0.475, 0.904], [0, 0.904]]);
  lathe(root, seam, [[0.489, 0.756], [0.494, 0.761], [0.492, 0.765]]);
  ellipsoid(root, shell, 0, 0.453, -0.032, 0.422, 0.394, 0.372);
  const face = at(root, 'Panel optik turret', 0, 0.342, 0.292);
  face.rotation.x = 0.32;
  disk(face, bezel, 0, 0, 0, 0.275, 0.050);
  disk(face, black, 0, 0, 0.026, 0.252, 0.012);

  if (rectWindow) {
    rounded(face, bezel, 0, 0.03, 0.032, 0.30, 0.175, 0.02, 0.025);
    rounded(face, black, 0, 0.03, 0.036, 0.27, 0.145, 0.016, 0.018);
    lens(face, 0, 0.03, 0.038, 0.092);
    if (diffuserBar) {
      rounded(face, bezel, 0, -0.125, 0.032, 0.17, 0.068, 0.018, 0.014);
      rounded(face, diffuser, 0, -0.125, 0.039, 0.145, 0.048, 0.010, 0.010);
    }
  } else {
    lens(face, 0, 0, 0.034, 0.139);
    for (const side of [-1, 1]) lamp(face, optic, side * 0.148, 0.106, 0.035, 0.027);
  }

  if (dahuaNotch) {
    rounded(root, shell, 0, 0.875, 0.45, 0.16, 0.055, 0.08, 0.015);
    logo(root, 'dahua', 0, 0.70, 0.492, 0.21);
  } else {
    logo(root, brandLabel, 0.275, 0.69, 0.415, 0.18).rotation.y = 0.52;
    if (colorVu) {
      const stripe = at(root, 'Garis ColorVu', 0.275, 0.635, 0.418);
      stripe.rotation.y = 0.52;
      box(stripe, colorVuMagenta, -0.052, 0, 0, 0.052, 0.012, 0.008);
      box(stripe, colorVuYellow, 0, 0, 0, 0.052, 0.012, 0.008);
      box(stripe, colorVuCyan, 0.052, 0, 0, 0.052, 0.012, 0.008);
    }
  }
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

// Photo-faithful Imou Bullet: smooth rounded white bullet, glossy black oval face, green LED, 2 side warm lamps, twin upright antennas
function imouBullet(root) {
  ribbedWallMount(root, 0.28, -0.40);
  const body = at(root, 'Bodi Imou Bullet', 0, 0.28, 0.08);
  body.rotation.x = Math.PI / 2;
  lathe(body, shell, [[0, -0.24], [0.19, -0.23], [0.245, -0.14], [0.265, 0.06], [0.262, 0.22], [0, 0.22]]);
  // Rounded glossy black front faceplate
  rounded(root, black, 0, 0.28, 0.30, 0.47, 0.47, 0.08, 0.17);
  lens(root, 0, 0.26, 0.34, 0.115);
  lamp(root, indicator, 0, 0.435, 0.338, 0.011);
  for (const side of [-1, 1]) lamp(root, emitter, side * 0.155, 0.255, 0.335, 0.032);
  twinAntennas(root, 0.265, 0.30, -0.06, 0.46, 0.02, false);
  logo(root, 'imou', 0.268, 0.28, 0.08, 0.16).rotation.y = Math.PI / 2;
}

// Photo-faithful Hikvision Value / Hybrid Light Bullet: matte black front cowl wrap + white rear body + rectangular lens & diffuser bar
function hikvisionBullet(root, { diffuserBar = true, longBody = false } = {}) {
  const depth = longBody ? 0.66 : 0.52;
  ribbedWallMount(root, 0.26, -0.44);
  // White rear two-thirds housing
  rounded(root, shell, 0, 0.26, -0.04, 0.40, 0.38, depth * 0.68, 0.07);
  // Signature Hikvision matte-black front wrap cowl
  rounded(root, black, 0, 0.26, depth * 0.28, 0.415, 0.395, depth * 0.42, 0.075);
  // Front recessed rectangular lens frame + optional bottom diffuser window
  const frontZ = depth * 0.49;
  rounded(root, bezel, 0, diffuserBar ? 0.305 : 0.265, frontZ, 0.27, 0.165, 0.022, 0.024);
  rounded(root, black, 0, diffuserBar ? 0.305 : 0.265, frontZ + 0.008, 0.24, 0.135, 0.015, 0.018);
  lens(root, 0, diffuserBar ? 0.305 : 0.265, frontZ + 0.012, 0.078);
  if (diffuserBar) {
    rounded(root, bezel, 0, 0.155, frontZ, 0.155, 0.072, 0.018, 0.014);
    rounded(root, diffuser, 0, 0.155, frontZ + 0.008, 0.132, 0.052, 0.010, 0.008);
  }
  logo(root, 'HIKVISION', 0.205, 0.265, -0.06, 0.22).rotation.y = Math.PI / 2;
}

// Photo-faithful Hikvision ColorVu Bullet (DS-2CE10KF0T-LPFS): white wrap sunshield, silver side stripe, bottom pedestal mount
function hikvisionColorVuBullet(root) {
  bottomPedestalMount(root, 0.02, -0.26);
  // White body + integrated white sunshield + silver accent band
  rounded(root, shell, 0, 0.34, 0.06, 0.40, 0.36, 0.56, 0.075);
  rounded(root, seam, 0, 0.37, 0.06, 0.408, 0.055, 0.54, 0.01);
  // Recessed black front face
  rounded(root, black, 0, 0.33, 0.335, 0.355, 0.315, 0.04, 0.055);
  rounded(root, bezel, 0, 0.375, 0.352, 0.25, 0.15, 0.018, 0.022);
  lens(root, 0, 0.375, 0.358, 0.074);
  rounded(root, bezel, 0, 0.24, 0.352, 0.135, 0.062, 0.016, 0.012);
  rounded(root, diffuser, 0, 0.24, 0.359, 0.112, 0.044, 0.008, 0.008);
  logo(root, 'HIKVISION', 0.205, 0.31, 0.08, 0.21).rotation.y = Math.PI / 2;
}

// Photo-faithful HiLook Bullet (THC-B120-PC/PS round lens, THC-B127-P rectangular window + white-light bar, bottom pedestal mount)
function hilookBullet(root, { whiteLight = false } = {}) {
  bottomPedestalMount(root, 0.02, -0.26);
  // White tapered hood & rear shell
  rounded(root, shell, 0, 0.34, 0.05, 0.41, 0.37, 0.54, 0.09);
  rounded(root, shell, 0, 0.46, 0.12, 0.425, 0.10, 0.54, 0.045);
  // Matte black recessed front bezel
  rounded(root, black, 0, 0.33, 0.315, 0.35, 0.31, 0.04, 0.06);
  if (whiteLight) {
    rounded(root, bezel, 0, 0.375, 0.332, 0.245, 0.145, 0.018, 0.022);
    lens(root, 0, 0.375, 0.338, 0.072);
    rounded(root, bezel, 0, 0.24, 0.332, 0.135, 0.062, 0.016, 0.012);
    rounded(root, diffuser, 0, 0.24, 0.339, 0.112, 0.044, 0.008, 0.008);
  } else {
    lens(root, 0, 0.335, 0.336, 0.125);
  }
  logo(root, 'HiLook', 0.21, 0.33, 0.02, 0.17).rotation.y = Math.PI / 2;
}

// Photo-faithful Dahua Cooper Bullet (DH-HAC-B1A21-U): sleek white faceted body, angled black front lip, rear ball-joint mount
function dahuaBullet(root) {
  ribbedWallMount(root, 0.26, -0.42);
  rounded(root, shell, 0, 0.26, 0.04, 0.38, 0.36, 0.50, 0.085);
  // Thin angled black front lip
  rounded(root, black, 0, 0.265, 0.285, 0.385, 0.365, 0.10, 0.06);
  lens(root, 0, 0.275, 0.336, 0.105);
  for (const side of [-1, 1]) lamp(root, optic, side * 0.095, 0.165, 0.335, 0.022);
  logo(root, 'dahua', 0.195, 0.265, 0.02, 0.19).rotation.y = Math.PI / 2;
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
  // 6 showroom display models
  'ezviz-c6n': (root) => ezvizIndoor(root, false),
  'imou-ranger-2-3mp': ranger,
  'ezviz-h6c-3mp': (root) => ezvizIndoor(root, true),
  'hilook-thc-t120-pc': (root) => turretCamera(root, 'HiLook'),
  'ezviz-h8c-4mp': h8c,
  'imou-cruiser-sc-3mp': cruiser,

  // 26 verified catalog models (photo-faithful per series)
  'ezviz-h1c': h1c,
  'ezviz-h6c-5mp': (root) => ezvizIndoor(root, true),
  'ezviz-h3c-color': h3cColor,
  'ezviz-h8c': h8c,
  'ezviz-h8c-4g': ezvizH8c4g,
  'ezviz-h9c-dual-3+3mp': ezvizDualLens,
  'ezviz-h9c-dual-5+5mp': ezvizDualLens,
  'imou-bullet-3mp': imouBullet,
  'imou-cruiser-dual-2-3+3mp': cruiserDual,
  'hikvision-ds-2ce16d0t-exlpf': (root) => hikvisionBullet(root, { diffuserBar: true }),
  'hikvision-ds-2ce76d0t-exlpf': (root) => turretCamera(root, 'HIKVISION', { rectWindow: true, diffuserBar: true }),
  'hikvision-ds-2ce16k0t-exlpf': (root) => hikvisionBullet(root, { diffuserBar: true }),
  'hikvision-ds-2ce76k0t-exlpf': (root) => turretCamera(root, 'HIKVISION', { rectWindow: true, diffuserBar: true }),
  'hikvision-ds-2ce16k0t-lpts': (root) => hikvisionBullet(root, { diffuserBar: true, longBody: true }),
  'hikvision-ds-2ce72kf0t-lpts': (root) => turretCamera(root, 'HIKVISION', { rectWindow: true, diffuserBar: true, colorVu: true }),
  'hikvision-ds-2ce10kf0t-lpfs': hikvisionColorVuBullet,
  'hikvision-ds-2ce70kf0t-lpfs': (root) => turretCamera(root, 'HIKVISION', { rectWindow: true, diffuserBar: true }),
  'hikvision-ds-2cd1021g0-i': (root) => hikvisionBullet(root, { diffuserBar: false }),
  'hikvision-ds-2cd1121g0-i': hikvisionDome,
  'hilook-thc-b120-pc': (root) => hilookBullet(root, { whiteLight: false }),
  'hilook-thc-t120-ps': (root) => turretCamera(root, 'HiLook'),
  'hilook-thc-b120-ps': (root) => hilookBullet(root, { whiteLight: false }),
  'hilook-thc-t127-p': (root) => turretCamera(root, 'HiLook', { rectWindow: true, diffuserBar: true }),
  'hilook-thc-b127-p': (root) => hilookBullet(root, { whiteLight: true }),
  'dahua-dh-hac-b1a21-u': dahuaBullet,
  'dahua-dh-hac-t1a21-u': (root) => turretCamera(root, 'dahua', { rectWindow: true, diffuserBar: false, dahuaNotch: true }),
};

const catalogModelDimensions = {
  'ezviz-h1c': { width: 53.89, depth: 53.89, height: 90.3 },
  'ezviz-h6c-5mp': { width: 88, depth: 88.2, height: 119 },
  'ezviz-h3c-color': { width: 72, depth: 157, height: 72 },
  'ezviz-h8c': { width: 100.05, depth: 129.19, height: 149.75 },
  'ezviz-h8c-4g': { width: 100, depth: 136, height: 140 },
  'ezviz-h9c-dual-3+3mp': { width: 145, depth: 116, height: 142 },
  'ezviz-h9c-dual-5+5mp': { width: 145, depth: 116, height: 142 },
  'imou-bullet-3mp': { width: 74.2, depth: 147.7, height: 74.2 },
  'imou-cruiser-dual-2-3+3mp': { width: 158.7, depth: 125, height: 201.9 },
  'hikvision-ds-2ce16d0t-exlpf': { width: 70, depth: 138.8, height: 70 },
  'hikvision-ds-2ce76d0t-exlpf': { width: 85, depth: 85, height: 84.6 },
  'hikvision-ds-2ce16k0t-exlpf': { width: 70, depth: 138.8, height: 70 },
  'hikvision-ds-2ce76k0t-exlpf': { width: 85, depth: 85, height: 84.6 },
  'hikvision-ds-2ce16k0t-lpts': { width: 66, depth: 179, height: 69.1 },
  'hikvision-ds-2ce72kf0t-lpts': { width: 110, depth: 110, height: 93 },
  'hikvision-ds-2ce10kf0t-lpfs': { width: 70, depth: 161.1, height: 70 },
  'hikvision-ds-2ce70kf0t-lpfs': { width: 85.02, depth: 85.02, height: 81.25 },
  'hikvision-ds-2cd1021g0-i': { width: 60.9, depth: 138.8, height: 57.9 },
  'hikvision-ds-2cd1121g0-i': { width: 110.8, depth: 110.8, height: 85.2 },
  'hilook-thc-b120-pc': { width: 62, depth: 165, height: 58 },
  'hilook-thc-t120-ps': { width: 85, depth: 85, height: 86.1 },
  'hilook-thc-b120-ps': { width: 60.9, depth: 152.8, height: 57.9 },
  'hilook-thc-t127-p': { width: 85.4, depth: 85.4, height: 71.46 },
  'hilook-thc-b127-p': { width: 70, depth: 162.7, height: 70 },
  'dahua-dh-hac-b1a21-u': { width: 70, depth: 146.1, height: 69.8 },
  'dahua-dh-hac-t1a21-u': { width: 85, depth: 85, height: 77.1 },
};

export function hasCameraModel(product) {
  return Boolean(product && builders[product.id]);
}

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
