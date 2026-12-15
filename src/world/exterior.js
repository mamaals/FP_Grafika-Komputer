import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STORE } from '../config.js';
import { beam, box, collisionBox, cylinder, mesh, randomFrom, standard } from './geometry.js';

export function buildSky(scene) {
  scene.fog = new T.FogExp2('#c6d9e5', 0.0145);
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      horizon: { value: new T.Color('#c6daf1') },
      blue: { value: new T.Color('#578fd8') },
      cloud: { value: new T.Color('#f5f3ec') },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 blue;
      uniform vec3 cloud;
      varying vec3 direction;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noiseAt(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.0),u.x),u.y);
      }
      void main() {
        vec3 d = normalize(direction);
        vec3 base = mix(horizon, blue, pow(max(d.y,0.0),0.38));
        vec2 uv = d.xz / (max(d.y, 0.025) + .24) * 2.65 + vec2(12.6,4.0);
        float n = noiseAt(uv) * .53 + noiseAt(uv*2.03) * .25 + noiseAt(uv*4.11) * .14 + noiseAt(uv*8.24) * .08;
        float clouds = smoothstep(.55,.76,n) * smoothstep(.02,.14,d.y) * .80;
        float light = pow(max(0., dot(d, normalize(vec3(-.63,.61,.46)))),12.)*.14;
        gl_FragColor = vec4(mix(base,cloud, clouds + light), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = mesh(scene, new T.SphereGeometry(103, 40, 22), material, 0, 0, 0, false);
  sky.renderOrder = -100;
  return sky;
}

function ground(root, mat, width, depth, x, y, z) {
  const plane = mesh(root, new T.PlaneGeometry(width, depth), mat, x, y, z, false);
  plane.rotation.x = -Math.PI / 2;
  plane.receiveShadow = true;
}

function makeTree(root, x, z, height, seed, species = 'shade') {
  const random = randomFrom(seed);
  const trunk = standard(species === 'pine' ? '#66574a' : '#645546', { roughness: 1 });
  const branchPoints = [];
  const base = new T.Vector3(x, 0, z);
  const fork = new T.Vector3(x + 0.15, height * 0.56, z);
  treeBranch(root, trunk, base, fork, height * 0.028, height * 0.019);
  const clusters = species === 'pine' ? 11 : 13;

  for (let i = 0; i < clusters; i++) {
    const angle = (i * 2.4 + random()) % (Math.PI * 2);
    const r = (0.42 + random() * 0.56) * height * (species === 'pine' ? 0.14 : 0.29);
    const crownY = height * (0.62 + random() * 0.33);
    const crown = new T.Vector3(x + Math.cos(angle) * r, crownY, z + Math.sin(angle) * r);
    branchPoints.push(crown);
    if (i % 2 === 0) treeBranch(root, trunk, fork, crown, height * 0.010, height * 0.003);
  }
  branchPoints.push(new T.Vector3(x + 0.08, height * 0.98, z));

  const foliage = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    standard('#ffffff', { roughness: 1, flatShading: true }),
    branchPoints.length * 8,
  );
  const leafShape = new T.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(-0.45, 0.65, 0, 1);
  leafShape.quadraticCurveTo(0.47, 0.63, 0, 0);
  const leaves = new T.InstancedMesh(
    new T.ShapeGeometry(leafShape, 2),
    standard('#ffffff', { side: T.DoubleSide, roughness: 0.82 }),
    branchPoints.length * 125,
  );
  const item = new T.Object3D();
  const color = new T.Color();
  const radius = height * (species === 'pine' ? 0.093 : 0.126);

  branchPoints.forEach((center, j) => {
    for (let i = 0; i < 8; i++) {
      item.position.set(center.x + (random() - 0.5) * radius * 1.28, center.y + (random() - 0.5) * radius * 0.82, center.z + (random() - 0.5) * radius * 1.28);
      item.rotation.set(random(), random() * Math.PI, random());
      item.scale.set(radius * (0.46 + random() * 0.43), radius * (species === 'pine' ? 1.6 : 0.71), radius * (0.44 + random() * 0.42));
      item.updateMatrix();
      foliage.setMatrixAt(j * 8 + i, item.matrix);
      foliage.setColorAt(j * 8 + i, color.setHSL(0.19 + random() * 0.10, 0.30 + random() * 0.27, 0.20 + random() * 0.17));
    }
    for (let i = 0; i < 125; i++) {
      const angle = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      const r = radius * (0.57 + random() * 0.75);
      item.position.set(center.x + Math.cos(angle) * Math.sin(phi) * r, center.y + Math.cos(phi) * r, center.z + Math.sin(angle) * Math.sin(phi) * r);
      item.rotation.set(random() * 6, random() * 6, random() * 6);
      const size = height * (0.025 + random() * 0.034);
      item.scale.set(size, size * 1.25, size);
      item.updateMatrix();
      leaves.setMatrixAt(j * 125 + i, item.matrix);
      leaves.setColorAt(j * 125 + i, color.setHSL(0.19 + random() * 0.1, 0.40 + random() * 0.20, 0.24 + random() * 0.21));
    }
  });
  foliage.castShadow = foliage.receiveShadow = true;
  leaves.receiveShadow = true;
  root.add(foliage, leaves);
}

function treeBranch(root, material, from, to, base, top) {
  const direction = to.clone().sub(from);
  const center = from.clone().addScaledVector(direction, 0.5);
  const branch = cylinder(root, material, ...center, top, base, direction.length(), 9);
  branch.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, direction.normalize());
}

function grassPatch(root, x, z, width, depth, seed) {
  const random = randomFrom(seed);
  const blade = new T.BufferGeometry();
  blade.setAttribute('position', new T.Float32BufferAttribute([-0.016, 0, 0, 0.016, 0, 0, 0.054, 0.29, 0.01], 3));
  blade.computeVertexNormals();
  const amount = Math.ceil(width * depth * 21);
  const blades = new T.InstancedMesh(blade, standard('#ffffff', { side: T.DoubleSide, roughness: 1 }), amount);
  const object = new T.Object3D();
  const color = new T.Color();
  for (let i = 0; i < amount; i++) {
    object.position.set(x + (random() - 0.5) * width, -0.035, z + (random() - 0.5) * depth);
    object.rotation.y = random() * 6.28;
    object.scale.setScalar(0.28 + random() * 0.8);
    object.updateMatrix();
    blades.setMatrixAt(i, object.matrix);
    blades.setColorAt(i, color.setHSL(0.15 + random() * 0.10, 0.35 + random() * 0.28, 0.26 + random() * 0.19));
  }
  blades.receiveShadow = true;
  root.add(blades);
}

function buildNeighbor(root, mat, x, z, width, color) {
  const depth = 5.3;
  const wall = standard(color, { roughness: 0.95 });
  const dark = standard('#37443e', { roughness: 0.85 });
  const roof = standard('#775d50', { roughness: 0.94 });
  box(root, wall, x, 1.42, z, width, 2.84, depth);
  for (const side of [-1, 1]) {
    const surface = box(root, roof, x, 3.28, z + side * 1.46, width + 0.6, 0.15, 3.15);
    surface.rotation.x = side * 0.34;
    for (let column = 0; column < width * 4; column++) {
      const seam = box(root, dark, x - width / 2 + column * 0.25, 3.36, z + side * 1.46, 0.021, 0.034, 3.10, false);
      seam.rotation.x = side * 0.34;
    }
  }
  for (const dx of [-width * 0.28, width * 0.28]) {
    box(root, mat.wood, x + dx, 1.63, z + depth / 2 + 0.024, 1.18, 1.26, 0.09);
    box(root, dark, x + dx, 1.63, z + depth / 2 + 0.078, 1.03, 1.10, 0.025);
    box(root, mat.wood, x + dx, 1.63, z + depth / 2 + 0.099, 0.06, 1.08, 0.025);
  }
}

function wire(root, material, start, end, sag) {
  const from = new T.Vector3(...start);
  const to = new T.Vector3(...end);
  const points = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const point = from.clone().lerp(to, t);
    point.y -= Math.sin(t * Math.PI) * sag;
    return point;
  });
  mesh(root, new T.TubeGeometry(new T.CatmullRomCurve3(points), 23, 0.017, 5, false), material, 0, 0, 0, false);
}

function loadInstancedTrees(root, placements, url, species, onAssetReady) {
  const loader = new GLTFLoader();
  loader.load(
    url,
    (gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(gltf.scene);
      const modelHeight = Math.max(0.001, bounds.max.y - bounds.min.y);
      const baseY = bounds.min.y;
      const meshes = [];
      gltf.scene.traverse((child) => {
        if (child.isMesh) meshes.push(child);
      });

      const dummy = new T.Object3D();
      const instanceMatrix = new T.Matrix4();
      const nearPlacements = placements.filter(([x, z]) => Math.abs(x) < 13 && z > -2 && z < 12);
      const farPlacements = placements.filter(([x, z]) => !(Math.abs(x) < 13 && z > -2 && z < 12));

      const addGroup = (groupPlacements, castShadow) => {
        if (!groupPlacements.length) return;
        for (const sourceMesh of meshes) {
          const instanced = new T.InstancedMesh(sourceMesh.geometry, sourceMesh.material, groupPlacements.length);
          instanced.castShadow = castShadow;
          instanced.receiveShadow = false;

          groupPlacements.forEach(([x, z, height, seed], index) => {
            const random = randomFrom(seed);
            const scale = height / modelHeight;
            const groundY = height < 2 ? 0.44 : 0;
            dummy.position.set(x, groundY - baseY * scale, z);
            dummy.rotation.set((random() - 0.5) * 0.04, random() * Math.PI * 2, (random() - 0.5) * 0.04);
            dummy.scale.setScalar(scale);
            dummy.updateMatrix();
            instanceMatrix.multiplyMatrices(dummy.matrix, sourceMesh.matrixWorld);
            instanced.setMatrixAt(index, instanceMatrix);
          });

          instanced.instanceMatrix.needsUpdate = true;
          instanced.computeBoundingSphere();
          root.add(instanced);
        }
      };

      addGroup(nearPlacements, true);
      addGroup(farPlacements, false);

      onAssetReady?.();
    },
    undefined,
    (error) => {
      console.warn('Failed to load GLB trees from', url, '- falling back to procedural trees:', error);
      for (const [x, z, height, seed] of placements) {
        makeTree(root, x, z, height, seed, species);
      }
      onAssetReady?.();
    },
  );
}

export function buildExterior(root, mat, obstacles, onAssetReady) {
  ground(root, mat.terrain, 180, 140, 0, -0.075, 0);
  ground(root, mat.asphalt, 144, 13.3, 0, -0.052, 16.75);
  ground(root, mat.sidewalk, 66, 2.93, 0, -0.004, 8.78);
  ground(root, mat.concrete, 14.3, 1.45, 0, 0.014, 6.65);
  const curb = standard('#8b8a7b');
  box(root, curb, 0, -0.022, 10.18, 66, 0.09, 0.12);
  const edgePaint = standard('#ccc8b5', { roughness: 0.85 });
  for (let i = -9; i <= 9; i++) ground(root, mat.roadPaint, 2.78, 0.105, i * 5.4 + 0.7, -0.050, 16.88);
  for (const z of [10.64, 22.84]) box(root, edgePaint, 0, -0.046, z, 124, 0.006, 0.075, false);

  buildNeighbor(root, mat, 14.2, -3.0, 6.6, '#a8a78e');
  buildNeighbor(root, mat, -15.6, -2.5, 6.8, '#9f8d6a');
  collisionBox(obstacles, 14.2, -3.0, 6.6, 5.3, 2.84);
  collisionBox(obstacles, -15.6, -2.5, 6.8, 5.3, 2.84);
  for (const side of [-1, 1]) {
    const x = side * 13.0;
    box(root, mat.exteriorPlaster, x, 0.34, 5.04, 11.6, 0.67, 0.22);
    box(root, mat.concrete, x, 0.67, 5.04, 11.65, 0.085, 0.29);
    box(root, mat.ink, x, 1.15, 5.04, 11.58, 0.046, 0.061);
    for (let i = 0; i < 39; i++) {
      const barX = x + (i - 19) * 0.295;
      box(root, mat.ink, barX, 1.04, 5.04, 0.031, 0.84, 0.038);
      const spear = box(root, mat.silver, barX, 1.47, 5.04, 0.081, 0.081, 0.024);
      spear.rotation.z = Math.PI / 4;
    }
    collisionBox(obstacles, x, 5.04, 11.6, 0.23, 1.47);
    for (const dx of [-4.85, 0, 4.85]) {
      box(root, mat.exteriorPlaster, x + dx, 0.81, 5.04, 0.41, 1.62, 0.46);
      box(root, mat.white, x + dx, 1.63, 5.04, 0.53, 0.15, 0.57);
    }
  }

  const trees = [
    [-10.4, 5.85, 8.3, 516, 'shade'], [10.2, 2.4, 7.0, 150, 'pine'],
    [17.2, 3.9, 7.8, 491, 'shade'], [-18.2, 3.5, 6.8, 290, 'pine'],
    [-11.2, -10.4, 8.5, 205, 'shade'], [4.4, -12.8, 8.1, 42, 'shade'],
    [12.0, -10.8, 8.5, 218, 'shade'], [-16, -10.5, 8.4, 394, 'shade'],
    [21, -8.5, 9.7, 45, 'pine'], [-21, -7.0, 7.4, 571, 'shade'],
    [7.95, 6.56, 1.45, 914, 'shade'], [-7.95, 6.56, 1.45, 634, 'shade'],
  ];
  const shadeTrees = [];
  const pineTrees = [];
  for (const entry of trees) {
    const [x, z, height, , species] = entry;
    if (height < 2) {
      cylinder(root, mat.concrete, x, 0.22, z, 0.39, 0.26, 0.44);
      cylinder(root, mat.soil, x, 0.45, z, 0.35, 0.35, 0.03);
    }
    if (species === 'pine') pineTrees.push(entry);
    else shadeTrees.push(entry);
    collisionBox(obstacles, x, z, 0.56, 0.56, height);
  }
  // This tree is across the road beyond the walkable area.
  shadeTrees.push([-4.8, 25.4, 8.6, 388, 'shade']);

  const vegetation = new T.Group();
  vegetation.name = 'Exterior vegetation';
  root.add(vegetation);
  const baseUrl = import.meta.env?.BASE_URL || '/';
  const treeGroups = [[shadeTrees, 'tree.glb', 'shade'], [pineTrees, 'tree2.glb', 'pine']];
  let pendingTrees = treeGroups.length;
  for (const [placements, file, species] of treeGroups) {
    loadInstancedTrees(vegetation, placements, `${baseUrl}textures/${file}`, species, () => {
      pendingTrees--;
      onAssetReady?.(pendingTrees === 0);
    });
  }
  grassPatch(vegetation, -11.9, 6.26, 9.3, 2.5, 68);
  grassPatch(vegetation, 12.8, 6.38, 10.9, 2.5, 82);

  const pole = standard('#545553', { roughness: 0.88 });
  const cable = standard('#343e40', { roughness: 0.92 });
  const red = standard('#8d3a33');
  for (const [x, z, h] of [[-8.32, 8.32, 8.9], [22.3, 8.15, 9.5], [-35, 8.6, 8.4]]) {
    cylinder(root, pole, x, h / 2, z, 0.072, 0.15, h, 13);
    cylinder(root, mat.concrete, x, 0.52, z, 0.151, 0.161, 1.02, 12);
    cylinder(root, red, x, 1.21, z, 0.14, 0.142, 0.35, 12);
    box(root, pole, x, h - 0.26, z, 0.83, 0.065, 0.073);
    for (const dx of [-0.31, 0.31]) cylinder(root, mat.white, x + dx, h - 0.19, z, 0.046, 0.046, 0.12, 10);
    collisionBox(obstacles, x, z, 0.3, 0.3, 9);
  }
  for (let i = 0; i < 3; i++) {
    const shift = i * 0.30;
    wire(root, cable, [-35, 8.18 - shift, 8.6], [-8.32, 8.72 - shift, 8.32], 0.66);
    wire(root, cable, [-8.32, 8.72 - shift, 8.32], [22.3, 9.32 - shift, 8.15], 0.76);
  }
  beam(root, cable, [-8.32, 7.83, 8.32], [-5.73, 4.15, 3.06], 0.021);
  return vegetation;
}
