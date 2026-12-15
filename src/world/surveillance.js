import * as T from 'three';
import { STORE } from '../config.js';
import { PRODUCTS } from '../products.js';
import { createCameraModel } from './cameras.js';
import { box, pane, canvasTexture, sign } from './geometry.js';

const ceiling = STORE.wallHeight - 0.15;
const tileWidth = 192;
const tileHeight = 108;
const movingInterval = 240;
const idleInterval = 550;
const slowFrameInterval = 400;
const monitorActivationDelay = 350;
const maxActiveDistance = 12.5;
const maxActiveZ = STORE.front + 1.2;
const indoorModel = PRODUCTS.find(({ id }) => id === 'hilook-thc-t120-pc');
const outdoorModel = PRODUCTS.find(({ id }) => id === 'ezviz-h8c-4mp');
const channels = [
  { label: 'DEPAN', mount: [-6.56, 3.16, STORE.gate + 0.29], lookAt: [-0.7, 0.65, 11.6], fov: 60, model: outdoorModel, wallMounted: true },
  { label: 'PINTU', mount: [6.42, ceiling, STORE.front - 1.87], lookAt: [0.15, 0.68, 3.35], fov: 49, model: indoorModel },
  { label: 'LORONG', mount: [6.46, ceiling, STORE.back + 0.45], lookAt: [-1.55, 0.90, -0.95], fov: 60, model: indoorModel },
  { label: 'KASIR', mount: [-6.43, ceiling, STORE.back + 0.49], lookAt: [-1.5, 1.0, -3.05], fov: 55, model: indoorModel },
];

function installCamera(root, { label, model, mount, lookAt, fov, wallMounted = false }) {
  const housing = createCameraModel(model);
  housing.name = `CCTV ${label}`;
  housing.scale.setScalar(0.68);
  const bounds = new T.Box3().setFromObject(housing);
  const height = bounds.max.y;
  const [x, y, z] = mount;
  housing.position.set(x, y - height, wallMounted ? z - bounds.min.z : z);
  const aim = new T.Vector3(...lookAt);
  const heading = aim.clone().sub(housing.position).setY(0).normalize();
  const panHead = wallMounted ? housing.getObjectByName('Kepala pan-tilt') : housing;
  panHead.rotation.y = Math.atan2(heading.x, heading.z);
  root.add(housing);
  housing.updateMatrixWorld(true);

  const camera = new T.PerspectiveCamera(fov, tileWidth / tileHeight, 0.055, 112);
  camera.name = `CCTV ${label} view`;
  camera.position.copy(housing.position).addScaledVector(heading, 0.13);
  camera.position.y += height * 0.22;
  if (wallMounted) {
    housing.getObjectByName('Panel lensa').getWorldPosition(camera.position);
    camera.position.addScaledVector(heading, 0.055);
  }
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  return camera;
}

function channelLabels() {
  return canvasTexture(tileWidth * 2, tileHeight * 2, (ctx, width, height) => {
    ctx.fillStyle = '#131b20';
    ctx.fillRect(tileWidth - 1, 0, 2, height);
    ctx.fillRect(0, tileHeight - 1, width, 2);
    ctx.font = 'bold 17px monospace';
    channels.forEach(({ label }, index) => {
      const x = (index % 2) * tileWidth;
      const y = Math.floor(index / 2) * tileHeight;
      ctx.fillStyle = 'rgba(9,15,18,.77)';
      ctx.fillRect(x + 7, y + 7, ctx.measureText(label).width + 15, 25);
      ctx.fillStyle = '#f6fbfa';
      ctx.fillText(label, x + 14, y + 25);
      ctx.fillStyle = '#ef735f';
      ctx.beginPath();
      ctx.arc(x + tileWidth - 14, y + 16, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}

export function buildSurveillance(root, mat, x, y, z) {
  const cameras = channels.map((channel) => installCamera(root, channel));
  const cameraFrusta = cameras.map((camera) => new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  ));
  const atlas = new T.WebGLRenderTarget(tileWidth * 2, tileHeight * 2, {
    type: T.UnsignedByteType,
    colorSpace: T.LinearSRGBColorSpace,
  });
  atlas.scissorTest = true;

  const screen = new T.Group();
  screen.name = 'Monitor CCTV';
  screen.position.set(x, y, z);
  root.add(screen);
  box(root, mat.ink, x, y, z - 0.043, 1.87, 1.10, 0.075);
  const videoMaterial = new T.MeshBasicMaterial({ map: atlas.texture, color: '#eef5f5', fog: false });
  const video = pane(screen, videoMaterial, 0, 0, 0, 1.77, 1.015);
  sign(screen, 1.77, 1.015, [0, 0, 0.001], channelLabels(), {
    transparent: true, depthWrite: false, toneMapped: false, fog: false,
  });

  const frustum = new T.Frustum();
  const viewProjection = new T.Matrix4();
  const screenPosition = new T.Vector3(x, y, z);
  const previousSkyPosition = new T.Vector3();
  let nextCapture = -Infinity;
  let monitorVisibleSince = null;
  const avatarCenter = new T.Vector3();
  const lastCapture = cameras.map(() => -Infinity);
  let currentChannel = 0;
  let prioritizePlayer = false;

  function update({ renderer, scene, sky, viewer, avatar, markers, vegetation }, time, dt, moving, active) {
    if (
      !active ||
      viewer.position.z <= z ||
      viewer.position.z > maxActiveZ ||
      viewer.position.distanceToSquared(screenPosition) > maxActiveDistance ** 2
    ) {
      monitorVisibleSince = null;
      return false;
    }
    viewProjection.multiplyMatrices(viewer.projectionMatrix, viewer.matrixWorldInverse);
    if (!frustum.setFromProjectionMatrix(viewProjection).intersectsObject(video)) {
      monitorVisibleSince = null;
      return false;
    }
    monitorVisibleSince ??= time;
    if (time < nextCapture || time - monitorVisibleSince < monitorActivationDelay) return false;

    const previousTarget = renderer.getRenderTarget();
    const previousFace = renderer.getActiveCubeFace();
    const previousMipmap = renderer.getActiveMipmapLevel();
    const shadowsNeedUpdate = renderer.shadowMap.needsUpdate;
    const shadowsAutoUpdate = renderer.shadowMap.autoUpdate;
    const avatarWasVisible = avatar.visible;
    const vegetationWasVisible = vegetation.visible;
    const visibleMarkers = markers.filter(({ visible }) => visible);
    let channel = currentChannel;
    let preferred = -1;
    if (moving && prioritizePlayer) {
      avatarCenter.copy(avatar.position).y += 0.9;
      for (let i = 0; i < cameraFrusta.length; i++) {
        if (cameraFrusta[i].containsPoint(avatarCenter) &&
            (preferred === -1 || lastCapture[i] < lastCapture[preferred])) preferred = i;
      }
      if (preferred !== -1) channel = preferred;
    }
    const camera = cameras[channel];
    const tileX = (channel % 2) * tileWidth;
    const tileY = (1 - Math.floor(channel / 2)) * tileHeight;
    atlas.viewport.set(tileX, tileY, tileWidth, tileHeight);
    atlas.scissor.copy(atlas.viewport);
    previousSkyPosition.copy(sky.position);

    try {
      // Hide the video surface from its own feeds and reuse the main view's shadow map.
      screen.visible = false;
      avatar.visible = true;
      // Indoor feeds retain the storefront and buildings without drawing distant foliage.
      if (!channels[channel].wallMounted) vegetation.visible = false;
      for (const marker of visibleMarkers) marker.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      sky.position.copy(camera.position);
      renderer.setRenderTarget(atlas);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(previousTarget, previousFace, previousMipmap);
      sky.position.copy(previousSkyPosition);
      renderer.shadowMap.autoUpdate = shadowsAutoUpdate;
      renderer.shadowMap.needsUpdate = shadowsNeedUpdate;
      for (const marker of visibleMarkers) marker.visible = true;
      avatar.visible = avatarWasVisible;
      vegetation.visible = vegetationWasVisible;
      screen.visible = true;
    }

    lastCapture[channel] = time;
    if (preferred === -1) currentChannel = (currentChannel + 1) % cameras.length;
    prioritizePlayer = !prioritizePlayer;
    const interval = moving ? movingInterval : idleInterval;
    nextCapture = time + (dt > 0.026 ? Math.max(interval, slowFrameInterval) : interval);
    return true;
  }

  return { update };
}
