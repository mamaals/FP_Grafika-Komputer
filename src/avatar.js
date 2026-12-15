import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cylinder, mesh, standard } from './world/geometry.js';

function ellipsoid(parent, material, x, y, z, width, height, depth) {
  const part = mesh(parent, new T.SphereGeometry(1, 18, 12), material, x, y, z);
  part.scale.set(width / 2, height / 2, depth / 2);
  return part;
}

function garment(parent, material, profile, depthScale) {
  const geometry = new T.LatheGeometry(profile.map(([radius, y]) => new T.Vector2(radius, y)), 24);
  const part = mesh(parent, geometry, material);
  part.scale.z = depthScale;
  return part;
}

function roundedPart(parent, material, x, y, z, width, height, depth, radius) {
  return mesh(parent, new RoundedBoxGeometry(width, height, depth, 2, radius), material, x, y, z);
}

function addShortHair(root, material) {
  const geometry = new T.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const { position, normal } = geometry.attributes;
  // Extend the hairline lower at the nape while leaving the forehead visible.
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const radial = Math.hypot(x, z);
    if (radial < 1e-5) continue;
    const angle = Math.acos(position.getY(i)) * (1 + 0.15 * z / radial);
    const scale = Math.sin(angle) / radial;
    position.setXYZ(i, x * scale, Math.cos(angle), z * scale);
    normal.setXYZ(i, x * scale, Math.cos(angle), z * scale);
  }
  const cap = mesh(root, geometry, material, 0, 1.587, -0.009);
  cap.scale.set(0.092, 0.135, 0.097);
}

function addBackpack(root) {
  const fabric = standard('#202123', { roughness: 0.96 });
  const straps = standard('#292a2c', { roughness: 0.96 });
  const bag = new T.Group();
  bag.position.set(0, 1.222, 0.159);
  bag.rotation.x = -0.08;
  root.add(bag);

  roundedPart(bag, fabric, 0, 0, 0, 0.286, 0.403, 0.166, 0.069);
  roundedPart(bag, straps, 0, -0.074, 0.071, 0.259, 0.194, 0.053, 0.026);

  for (const side of [-1, 1]) {
    const strapPath = new T.CatmullRomCurve3([
      [0.104, 1.382, 0.169], [0.127, 1.435, 0.071], [0.130, 1.440, -0.049],
      [0.131, 1.366, -0.099], [0.143, 1.210, -0.112], [0.147, 1.062, -0.057],
      [0.130, 1.044, 0.149],
    ].map(([x, y, z]) => new T.Vector3(side * x, y, z)));
    mesh(root, new T.TubeGeometry(strapPath, 18, 0.018, 6, false), straps);
  }
}

function createFallbackAvatar() {
  const root = new T.Group();
  const shirt = standard('#92918d', { roughness: 0.94 });
  const trim = standard('#777974', { roughness: 0.94 });
  const trousers = standard('#232428', { roughness: 0.95 });
  const shoe = standard('#202124', { roughness: 0.86 });
  const sole = standard('#333434', { roughness: 0.95 });
  const skin = standard('#bd866b', { roughness: 0.87 });
  const hair = standard('#201c1b', { roughness: 0.94 });

  ellipsoid(root, trousers, 0, 0.868, 0, 0.331, 0.210, 0.200);
  garment(root, shirt, [[0, 0.858], [0.173, 0.858], [0.176, 0.881], [0.179, 0.938],
    [0.165, 1.058], [0.174, 1.210], [0.195, 1.344], [0.191, 1.387], [0.160, 1.421],
    [0.087, 1.462], [0, 1.462]], 0.61);
  cylinder(root, skin, 0, 1.486, -0.001, 0.045, 0.055, 0.117);
  garment(root, trim, [[0.061, 1.448], [0.068, 1.462], [0.060, 1.492], [0.052, 1.494]], 0.94);
  roundedPart(root, trim, 0, 1.163, -0.104, 0.017, 0.435, 0.018, 0.004);
  for (const side of [-1, 1]) {
    const collar = roundedPart(root, shirt, side * 0.039, 1.437, -0.062, 0.051, 0.093, 0.020, 0.008);
    collar.rotation.x = -0.47;
    collar.rotation.z = side * 0.43;
  }

  ellipsoid(root, skin, 0, 1.587, -0.009, 0.173, 0.211, 0.183);
  addShortHair(root, hair);
  ellipsoid(root, skin, 0, 1.577, -0.097, 0.036, 0.039, 0.035);
  for (const side of [-1, 1]) {
    ellipsoid(root, skin, side * 0.087, 1.586, -0.004, 0.026, 0.049, 0.031);
    ellipsoid(root, hair, side * 0.034, 1.607, -0.091, 0.014, 0.007, 0.006);
  }
  addBackpack(root);

  const limbs = [];
  for (const side of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(side * 0.188, 1.379, 0);
    arm.rotation.z = side * 0.095;
    root.add(arm);
    garment(arm, shirt, [[0, -0.444], [0.036, -0.444], [0.041, -0.408], [0.050, -0.290],
      [0.055, -0.180], [0.063, -0.079], [0.064, -0.005], [0.052, 0.030], [0, 0.048]], 0.94);
    cylinder(arm, trim, 0, -0.427, 0, 0.039, 0.036, 0.033);
    ellipsoid(arm, skin, 0, -0.478, -0.004, 0.066, 0.091, 0.050);

    const leg = new T.Group();
    leg.position.set(side * 0.091, 0.870, 0);
    root.add(leg);
    garment(leg, trousers, [[0, -0.804], [0.054, -0.804], [0.056, -0.752], [0.063, -0.568],
      [0.068, -0.435], [0.076, -0.313], [0.088, -0.166], [0.090, -0.037],
      [0.078, 0.026], [0, 0.034]], 1.10);
    roundedPart(leg, shoe, 0, -0.799, -0.058, 0.129, 0.100, 0.244, 0.049);
    roundedPart(leg, sole, 0, -0.853, -0.061, 0.136, 0.034, 0.252, 0.016);
    limbs.push({ side, arm, leg });
  }
  return { root, limbs };
}

export function createAvatar() {
  const root = new T.Group();
  const fallback = createFallbackAvatar();
  fallback.root.traverse((part) => {
    part.castShadow = false;
  });
  root.add(fallback.root);
  let requested = false;
  let changed = false;
  let animation;

  function load() {
    if (requested) return;
    requested = true;
    const url = `${import.meta.env.BASE_URL}models/player-casual.glb`;
    new GLTFLoader().load(url, ({ scene, animations }) => {
      const idleClip = T.AnimationClip.findByName(animations, 'idle');
      const walkClip = T.AnimationClip.findByName(animations, 'walk');
      const runClip = T.AnimationClip.findByName(animations, 'run');
      if (!idleClip || !walkClip || !runClip) return;

      const model = new T.Group();
      scene.rotation.y = Math.PI;
      model.add(scene);
      const mixer = new T.AnimationMixer(scene);
      const idle = mixer.clipAction(idleClip).play();
      const walk = mixer.clipAction(walkClip).setEffectiveWeight(0).play();
      const run = mixer.clipAction(runClip).setEffectiveWeight(0).play();
      mixer.update(0);

      const bounds = new T.Box3().setFromObject(model, true);
      if (bounds.isEmpty() || bounds.max.y <= bounds.min.y) return;
      const scale = 1.72 / (bounds.max.y - bounds.min.y);
      model.scale.setScalar(scale);
      model.position.y = -bounds.min.y * scale;
      scene.traverse((part) => {
        if (!part.isMesh) return;
        // The floor draws the moving contact shadow without another shadow-map pass.
        part.castShadow = false;
        part.receiveShadow = false;
        part.frustumCulled = false;

        const materials = Array.isArray(part.material) ? part.material : [part.material];
        for (const material of materials) {
          if (!material.isMeshStandardMaterial) continue;
          material.flatShading = false;
          material.normalMap = null;
          material.metalness = 0;
          material.roughnessMap = null;
          material.roughness = 0.92;
        }
      });
      fallback.root.visible = false;
      root.add(model);
      animation = { mixer, idle, walk, run };
      changed = true;
    }, undefined, (error) => console.warn('Player model could not be loaded', error));
  }

  function update(dt, walkTime, walkBlend, speed) {
    if (animation) {
      const { mixer, idle, walk, run } = animation;
      const runWeight = T.MathUtils.smoothstep(speed, 3.4, 5.65) * walkBlend;
      idle.setEffectiveWeight(1 - walkBlend);
      walk.setEffectiveWeight(walkBlend - runWeight);
      run.setEffectiveWeight(runWeight);
      walk.setEffectiveTimeScale(T.MathUtils.clamp(speed / 3.25, 0.5, 1.3));
      mixer.update(dt);
    } else {
      const swing = Math.sin(walkTime) * walkBlend;
      for (const { side, arm, leg } of fallback.limbs) {
        leg.rotation.x = side * swing * 0.65;
        arm.rotation.x = -side * swing * 0.49;
      }
    }

    const modelChanged = changed;
    changed = false;
    return modelChanged;
  }

  return { root, load, update };
}
