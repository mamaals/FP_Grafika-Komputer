import { addPlayerContactShadow } from './contact-shadow.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildExterior, buildSky } from './exterior.js';
import { createCashierNPC } from './cashier.js';
import { buildInterior } from './interior.js';
import { createMaterials } from './materials.js';
import { captureStorefrontReflection } from './reflections.js';
import { buildStore, CEILING_FIXTURES } from './store.js';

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
  scene.add(new T.HemisphereLight('#e5efff', '#b6ae9f', 1.42));
  const sun = new T.DirectionalLight('#fff4e5', 2.65);
  sun.position.set(-17, 16.5, 14.5);
  sun.target.position.set(0, 0, 2);
  const shadow = sun.shadow;
  sun.castShadow = true;
  shadow.mapSize.set(2048, 2048);
  Object.assign(shadow.camera, { left: -25, right: 25, bottom: -24, top: 24, near: 0.3, far: 59 });
  shadow.bias = -0.0002;
  shadow.normalBias = 0.037;
  shadow.radius = 2.2;
  scene.add(sun, sun.target);

  // Wide beams light the displays and the aisle beneath the ceiling fixtures.
  for (const { x, z, intensity } of CEILING_FIXTURES) {
    const light = new T.SpotLight('#fff8ed', intensity * 0.76, 8, 1.40, 0.96, 2);
    light.position.set(x, 3.84, z);
    light.target.position.set(x * 0.87, 0, z);
    scene.add(light, light.target);
  }
}

export function createWorld({ onAssetReady, storefrontTexture } = {}) {
  const scene = new T.Scene();
  const exterior = new T.Group();
  const store = new T.Group();
  const furniture = new T.Group();
  const products = new T.Group();
  scene.add(exterior, store, furniture, products);
  const sky = buildSky(scene);
  lightWorld(scene);
  const obstacles = [];
  const materials = createMaterials(CEILING_FIXTURES);
  const { terrain, asphalt, roadPaint, sidewalk, concrete, apron, tile } = materials;
  const playerContactShadow = addPlayerContactShadow([
    terrain, asphalt, roadPaint, sidewalk, concrete, apron, tile,
  ]);
  let storefrontReflectionPending = true;
  function handleExteriorReady(allTreesReady) {
    if (allTreesReady) storefrontReflectionPending = true;
    onAssetReady?.();
  }
  function updateStorefrontReflection(renderer) {
    if (!storefrontReflectionPending) return false;
    storefrontReflectionPending = false;
    captureStorefrontReflection(renderer, scene, sky, materials.storefrontGlass, [exterior, store]);
    return true;
  }

  const vegetation = buildExterior(exterior, materials, obstacles, handleExteriorReady);
  const cameraSurfaces = buildStore(store, materials, obstacles, storefrontTexture);
  const { displays, surveillance } = buildInterior(furniture, products, materials, obstacles);
  for (const root of [exterior, store, furniture, products]) batchStatic(root);
  const cashier = createCashierNPC(scene, obstacles, onAssetReady);
  return { scene, sky, obstacles, cameraSurfaces, displays, cashier, surveillance, vegetation, playerContactShadow, updateStorefrontReflection };
}
