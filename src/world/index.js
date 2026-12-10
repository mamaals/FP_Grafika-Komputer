import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildExterior, buildSky } from './exterior.js';
import { createCashierNPC } from './cashier.js';
import { buildInterior } from './interior.js';
import { createMaterials } from './materials.js';
import { buildStore } from './store.js';

function batchStatic(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.material.visible || mesh.material.transparent || mesh.material.isShaderMaterial) return;
    const geometryType = mesh.geometry.type === 'BufferGeometry' ? 'buffer' : 'surface';
    const key = [mesh.material.id, mesh.castShadow, mesh.receiveShadow, geometryType].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  });

  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map((item) => {
      const geometry = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry.clone();
      geometry.applyMatrix4(item.matrixWorld);
      return geometry;
    });
    const geometry = mergeGeometries(geometries);
    for (const item of geometries) item.dispose();
    if (!geometry) continue;
    const batch = new T.Mesh(geometry, meshes[0].material);
    batch.castShadow = meshes[0].castShadow;
    batch.receiveShadow = meshes[0].receiveShadow;
    for (const item of meshes) item.removeFromParent();
    root.add(batch);
  }
}

function lightWorld(scene) {
  scene.add(new T.HemisphereLight('#e1efff', '#b8a186', 1.45));
  const sun = new T.DirectionalLight('#ffecd0', 2.75);
  sun.position.set(-13, 20, 16);
  sun.target.position.set(0, 0, 2);
  const shadow = sun.shadow;
  sun.castShadow = true;
  shadow.mapSize.set(2048, 2048);
  Object.assign(shadow.camera, { left: -25, right: 25, bottom: -24, top: 24, near: 0.3, far: 59 });
  shadow.bias = -0.0002;
  shadow.normalBias = 0.055;
  shadow.radius = 2.2;
  scene.add(sun, sun.target);

  for (const [x, z] of [[-3.8, -4.2], [3.8, -3.7], [0, 0.56]]) {
    const light = new T.PointLight('#ffead3', 34, 10, 2);
    light.position.set(x, 3.72, z);
    scene.add(light);
  }
}

export function createWorld({ onAssetReady } = {}) {
  const scene = new T.Scene();
  const exterior = new T.Group();
  const store = new T.Group();
  const furniture = new T.Group();
  const products = new T.Group();
  scene.add(exterior, store, furniture, products);
  const sky = buildSky(scene);
  lightWorld(scene);
  const obstacles = [];
  const materials = createMaterials();
  buildExterior(exterior, materials, obstacles, onAssetReady);
  buildStore(store, materials, obstacles);
  const displays = buildInterior(furniture, products, materials, obstacles);
  for (const root of [exterior, store, furniture, products]) batchStatic(root);
  const cashier = createCashierNPC(scene, obstacles);
  return { scene, sky, obstacles, displays, cashier };
}
