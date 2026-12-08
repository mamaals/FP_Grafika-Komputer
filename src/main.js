import * as T from 'three';
import { START, STORE } from './config.js';
import { Player } from './player.js';
import { byId, createUI } from './ui.js';
import { createWorld } from './world/index.js';
import './style.css';

function start() {
  const canvas = byId('world');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;

  const { scene, sky, obstacles, displays } = createWorld();
  const camera = new T.PerspectiveCamera(51, 1, 0.08, 125);
  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const forward = new T.Vector3();
  const direction = new T.Vector3();
  const hitMeshes = displays.flatMap(({ target, icon }) => [target, icon]);
  const displayById = new Map(displays.map((display) => [display.product.id, display]));
  const inspect = byId('inspect');
  const inspectProduct = byId('inspect-product');
  const crosshair = byId('crosshair');
  let target = null;
  let paused = false;
  let began = false;
  let lastLocation = '';
  let needsRender = true;
  const lastPosition = new T.Vector3();
  const lastOrientation = new T.Quaternion();

  const keyCaps = {
    KeyW: document.querySelector('[data-key="KeyW"]'),
    KeyA: document.querySelector('[data-key="KeyA"]'),
    KeyS: document.querySelector('[data-key="KeyS"]'),
    KeyD: document.querySelector('[data-key="KeyD"]'),
    Shift: document.querySelector('[data-key="Shift"]'),
  };

  function syncHudKeys() {
    const keys = player.keys;
    keyCaps.KeyW?.classList.toggle('pressed', keys.has('KeyW') || keys.has('ArrowUp'));
    keyCaps.KeyA?.classList.toggle('pressed', keys.has('KeyA') || keys.has('ArrowLeft'));
    keyCaps.KeyS?.classList.toggle('pressed', keys.has('KeyS') || keys.has('ArrowDown'));
    keyCaps.KeyD?.classList.toggle('pressed', keys.has('KeyD') || keys.has('ArrowRight'));
    keyCaps.Shift?.classList.toggle('pressed', keys.has('ShiftLeft') || keys.has('ShiftRight'));
  }

  const ui = createUI({
    hasDisplay: (product) => displayById.has(product.id),
    onPause: (pause) => {
      paused = pause;
      player.setPaused(pause);
      syncHudKeys();
    },
    onLocate: (product) => {
      const display = displayById.get(product.id);
      if (!display) return;
      player.glideTo(display.viewPosition, display.viewYaw, -0.15);
      needsRender = true;
      beginVisit();
    },
  });

  const player = new Player(scene, canvas, camera, obstacles, (x, y) => {
    const bounds = canvas.getBoundingClientRect();
    const directHit = hitProduct((x - bounds.left) / bounds.width * 2 - 1, 1 - (y - bounds.top) / bounds.height * 2);
    if (directHit) ui.showProduct(directHit);
  });

  function beginVisit() {
    if (began) return;
    began = true;
    byId('welcome').hidden = true;
    byId('return').hidden = false;
  }

  function isReachable(display) {
    return display.center.distanceToSquared(player.focusPoint) <= 4.15 ** 2 && player.canSee(display.center);
  }

  function hitProduct(x, y) {
    pointer.set(x, y);
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects(hitMeshes, false);
    for (const hit of hits) {
      const { product } = hit.object.userData;
      if (isReachable(displayById.get(product.id))) return product;
    }
    return null;
  }

  function aimProduct() {
    const hit = hitProduct(0, 0);
    if (hit) return hit;
    camera.getWorldDirection(forward);
    let bestAlignment = 0.94;
    let result = null;
    for (const display of displays) {
      if (!isReachable(display)) continue;
      direction.copy(display.center).sub(camera.position).normalize();
      const alignment = forward.dot(direction);
      if (alignment > bestAlignment) {
        bestAlignment = alignment;
        result = display.product;
      }
    }
    return result;
  }

  function setMode(mode) {
    player.setMode(mode);
    renderer.shadowMap.needsUpdate = true;
    needsRender = true;
    byId('first').setAttribute('aria-pressed', String(mode === 'first'));
    byId('third').setAttribute('aria-pressed', String(mode === 'third'));
  }

  function goInside() {
    player.glideTo(STORE.interiorSpawn, 0, -0.04);
    needsRender = true;
    beginVisit();
  }

  function goOutside() {
    player.glideTo(START.position, START.yaw, START.pitch);
    began = false;
    needsRender = true;
    byId('welcome').hidden = false;
    byId('return').hidden = true;
  }

  inspect.addEventListener('click', () => { if (target) ui.showProduct(target); });
  byId('enter').addEventListener('click', goInside);
  byId('return').addEventListener('click', goOutside);
  byId('first').addEventListener('click', () => setMode('first'));
  byId('third').addEventListener('click', () => setMode('third'));

  window.addEventListener('keydown', (event) => {
    if (paused || event.altKey || event.ctrlKey || event.metaKey) return;
    if (player.input(event.code, true)) {
      event.preventDefault();
      syncHudKeys();
      if (event.code !== 'ShiftLeft' && event.code !== 'ShiftRight') beginVisit();
    }
    if (event.repeat) return;
    if (event.code === 'KeyV') setMode(player.mode === 'first' ? 'third' : 'first');
    if (event.code === 'KeyC') ui.showCatalog();
    if (event.code === 'KeyE' && target) ui.showProduct(target);
  });
  window.addEventListener('keyup', (event) => {
    if (player.input(event.code, false)) syncHudKeys();
  });
  window.addEventListener('blur', () => {
    player.setPaused(paused);
    syncHudKeys();
  });

  for (const button of document.querySelectorAll('[data-move]')) {
    button.addEventListener('pointerdown', (event) => {
      button.setPointerCapture(event.pointerId);
      player.input(button.dataset.move, true);
      syncHudKeys();
      beginVisit();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, () => {
        player.input(button.dataset.move, false);
        syncHudKeys();
      });
    }
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    camera.aspect = width / height;
    const fov = 2 * Math.atan(Math.tan(T.MathUtils.degToRad(24)) / camera.aspect);
    camera.fov = T.MathUtils.clamp(T.MathUtils.radToDeg(fov), 51, 88);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    needsRender = true;
  }
  window.addEventListener('resize', resize);
  resize();

  scene.updateMatrixWorld(true);
  let previousTime = performance.now();
  let frame = 0;
  let renderOnResume = true;
  renderer.setAnimationLoop((time) => {
    const dt = Math.max(0, Math.min((time - previousTime) / 1000, 0.05));
    previousTime = time;
    if (paused) {
      ui.renderPreview(dt);
      renderOnResume = true;
      return;
    }
    player.update(dt);
    if (frame++ % 3 === 0 || renderOnResume) {
      const nextTarget = aimProduct();
      if (target !== nextTarget) {
        needsRender = true;
        target = nextTarget;
        inspect.hidden = !target;
        crosshair.classList.toggle('active', Boolean(target));
        if (target) {
          inspectProduct.textContent = target.brand + ' ' + target.name;
        }
      }
      const { x, z } = player.position;
      const inside = Math.abs(x) < STORE.width / 2 && z < STORE.front && z > STORE.back;
      const where = inside ? 'Di dalam toko' : 'Depan toko';
      if (lastLocation !== where) {
        lastLocation = where;
        needsRender = true;
        byId('location').textContent = where;
      }
      for (const display of displays) {
        const visible = inside && player.focusPoint.distanceToSquared(display.center) < 8.5 ** 2;
        if (display.icon.visible !== visible) needsRender = true;
        display.icon.visible = visible;
        display.icon.scale.setScalar(target === display.product ? 0.42 : 0.32);
      }
      renderOnResume = false;
    }
    const cameraMoved = !camera.position.equals(lastPosition) || !camera.quaternion.equals(lastOrientation);
    const avatarMoved = player.mode === 'third' && (cameraMoved || player.walkBlend > 0);
    if (needsRender || cameraMoved || avatarMoved) {
      renderer.shadowMap.needsUpdate ||= avatarMoved;
      sky.position.copy(camera.position);
      renderer.render(scene, camera);
      lastPosition.copy(camera.position);
      lastOrientation.copy(camera.quaternion);
      needsRender = false;
    }
  });
}

try {
  start();
} catch (error) {
  console.error(error);
  byId('error').textContent = 'Showroom 3D gagal dimuat. Pastikan akselerasi grafis dan WebGL aktif di browser.';
  byId('error').hidden = false;
}
