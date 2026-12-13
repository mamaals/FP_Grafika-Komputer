import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { canvasTexture, collisionBox } from './geometry.js';

function cashierMarkerTexture() {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#162b3a';
    ctx.strokeStyle = '#f5f2e9';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(35, 35, 58, 58, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#f5f2e9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(47, 48, 34, 24, 5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(56, 72);
    ctx.lineTo(52, 81);
    ctx.lineTo(64, 72);
    ctx.stroke();

    ctx.fillStyle = '#e8825a';
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.arc(64 + dx, 60, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function configureCashierMaterials(model) {
  model.traverse((child) => {
    if (!child.isMesh) return;
    const matList = Array.isArray(child.material) ? child.material : [child.material];
    const hasTransparentLayer = matList.some((m) => m && m.transparent);
    child.castShadow = !hasTransparentLayer;
    child.receiveShadow = true;
    if (child.isSkinnedMesh) {
      child.frustumCulled = false;
    }
    for (const mat of matList) {
      if (!mat) continue;
      if (mat.name && /cornea|tearline|occlusion/i.test(mat.name)) {
        mat.depthWrite = false;
      }
    }
  });
}

export function createCashierNPC(scene, obstacles, onAssetReady) {
  const x = 0;
  const z = -2.2;

  const root = new T.Group();
  root.position.set(x, 0, z);
  root.rotation.y = 0;
  scene.add(root);

  let loadedModel = null;
  let baseScale = 1;
  let idleTime = 0;

  const baseUrl = import.meta.env?.BASE_URL || '/';
  const loader = new GLTFLoader();
  loader.load(
    baseUrl + 'models/william-asisten.glb',
    (gltf) => {
      const model = gltf.scene;
      configureCashierMaterials(model);

      // Normalize height to 1.75 m and seat feet flush on y = 0.
      model.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(model);
      const size = bounds.getSize(new T.Vector3());
      const boxCenter = bounds.getCenter(new T.Vector3());
      const targetHeight = 1.75;
      baseScale = size.y > 0.001 ? targetHeight / size.y : 1;

      model.scale.setScalar(baseScale);
      model.position.set(-boxCenter.x * baseScale, -bounds.min.y * baseScale, -boxCenter.z * baseScale);
      root.add(model);
      loadedModel = model;

      onAssetReady?.();
    },
    undefined,
    (error) => {
      console.error('Failed to load william-asisten.glb:', error);
    },
  );

  // Collision box around William in the center of the store (below sightline height so canSee() is not self-blocked).
  collisionBox(obstacles, x, z, 0.64, 0.56, 1.05);

  // Invisible raycast hit volume covering William's body & head.
  const center = new T.Vector3(x, 1.48, z + 0.06);
  const target = new T.Mesh(
    new T.BoxGeometry(0.76, 1.35, 0.64),
    new T.MeshBasicMaterial({ visible: false }),
  );
  target.position.copy(center);
  target.userData.cashier = true;
  scene.add(target);

  // Floating chat bubble marker sprite above William's head.
  const icon = new T.Sprite(
    new T.SpriteMaterial({ map: cashierMarkerTexture(), transparent: true, depthWrite: false, toneMapped: false }),
  );
  icon.position.set(x, 2.02, z + 0.02);
  icon.scale.setScalar(0.36);
  icon.userData.cashier = true;
  scene.add(icon);

  function update(dt, playerPosition) {
    idleTime += dt;
    if (loadedModel) {
      loadedModel.scale.set(baseScale, baseScale * (1 + Math.sin(idleTime * 1.9) * 0.0035), baseScale);
    }

    // Gently orient William toward the visitor when they approach in front of him.
    let desiredYaw = 0;
    if (playerPosition) {
      const dx = playerPosition.x - x;
      const dz = playerPosition.z - z;
      const distSq = dx * dx + dz * dz;
      if (distSq < 7.0 ** 2 && dz > -0.4) {
        desiredYaw = T.MathUtils.clamp(Math.atan2(dx, dz), -0.45, 0.45);
      }
    }
    root.rotation.y = T.MathUtils.lerp(root.rotation.y, desiredYaw, Math.min(1, dt * 3.0));
  }

  return {
    name: 'William',
    role: 'Asisten',
    root,
    target,
    icon,
    center,
    viewPosition: [x, 0, z + 1.85],
    viewYaw: 0,
    update,
  };
}
