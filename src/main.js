import * as T from 'three';
import { START, STORE } from './config.js';
import { Player } from './player.js';
import { PRODUCTS } from './products.js';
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

  let needsRender = true;
  let compileQueued = false;
  function warmupShaders() {
    if (compileQueued) return;
    compileQueued = true;
    const finish = () => {
      compileQueued = false;
      renderer.shadowMap.needsUpdate = true;
      needsRender = true;
    };
    if (typeof renderer.compileAsync === 'function') {
      renderer.compileAsync(scene, camera).then(finish, finish);
    } else {
      renderer.compile(scene, camera);
      finish();
    }
  }
  const { scene, sky, obstacles, cameraSurfaces, displays, cashier, surveillance, vegetation, updateStorefrontReflection } = createWorld({
    onAssetReady: () => {
      warmupShaders();
    },
  });
  const camera = new T.PerspectiveCamera(51, 1, 0.08, 125);
  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const forward = new T.Vector3();
  const direction = new T.Vector3();
  const hitMeshes = [
    ...displays.flatMap(({ target, icon }) => [target, icon]),
    cashier.target,
    cashier.icon,
  ];
  const displayById = new Map(displays.map((display) => [display.product.id, display]));
  const inspect = byId('inspect');
  const inspectLabel = byId('inspect-label');
  const inspectProduct = byId('inspect-product');
  const crosshair = byId('crosshair');
  const settingsWrap = byId('settings-wrap');
  const settingsToggle = byId('settings-toggle');
  const settingsMenu = byId('settings-menu');
  let target = null;
  let paused = false;
  let began = false;
  const lastPosition = new T.Vector3();
  const lastOrientation = new T.Quaternion();

  function setSettingsOpen(open) {
    settingsMenu.hidden = !open;
    settingsToggle.setAttribute('aria-expanded', String(open));
  }

  const ui = createUI({
    hasDisplay: (product) => displayById.has(product.id),
    onPause: (pause) => {
      if (pause) setSettingsOpen(false);
      paused = pause;
      player.setPaused(pause);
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
    const directHit = hitInteractable((x - bounds.left) / bounds.width * 2 - 1, 1 - (y - bounds.top) / bounds.height * 2);
    if (directHit) activateTarget(directHit);
  }, cameraSurfaces);
  const surveillanceView = {
    renderer, scene, sky, vegetation, viewer: camera, avatar: player.avatar.root,
    markers: [...displays.map(({ icon }) => icon), cashier.icon],
  };

  function beginVisit() {
    if (began) return;
    began = true;
    player.avatar.load();
    byId('welcome').hidden = true;
    byId('return').hidden = false;
  }

  function isReachable(display) {
    return display.center.distanceToSquared(player.focusPoint) <= 4.15 ** 2 && player.canSee(display.center);
  }

  function isCashierReachable() {
    return cashier.center.distanceToSquared(player.focusPoint) <= 4.65 ** 2 && player.canSee(cashier.center);
  }

  function activateTarget(hit) {
    if (hit.type === 'cashier') ui.showCashier();
    else ui.showProduct(hit.product);
  }

  function sameTarget(a, b) {
    if (a === b) return true;
    if (!a || !b || a.type !== b.type) return false;
    return a.type === 'cashier' || a.product === b.product;
  }

  function hitInteractable(x, y) {
    pointer.set(x, y);
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects(hitMeshes, false);
    for (const hit of hits) {
      if (hit.object.userData.cashier) {
        if (isCashierReachable()) return { type: 'cashier', cashier };
        continue;
      }
      const { product } = hit.object.userData;
      if (product && isReachable(displayById.get(product.id))) return { type: 'product', product };
    }
    return null;
  }

  function aimInteractable() {
    const hit = hitInteractable(0, 0);
    if (hit) return hit;
    camera.getWorldDirection(forward);
    let bestAlignment = 0.94;
    let result = null;
    if (isCashierReachable()) {
      direction.copy(cashier.center).sub(camera.position).normalize();
      const alignment = forward.dot(direction);
      if (alignment > bestAlignment) {
        bestAlignment = alignment;
        result = { type: 'cashier', cashier };
      }
    }
    for (const display of displays) {
      if (!isReachable(display)) continue;
      direction.copy(display.center).sub(camera.position).normalize();
      const alignment = forward.dot(direction);
      if (alignment > bestAlignment) {
        bestAlignment = alignment;
        result = { type: 'product', product: display.product };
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

  inspect.addEventListener('click', () => { if (target) activateTarget(target); });
  byId('enter').addEventListener('click', goInside);
  byId('welcome-catalog').addEventListener('click', () => ui.showCatalog());
  byId('return').addEventListener('click', goOutside);
  settingsToggle.addEventListener('click', () => setSettingsOpen(settingsMenu.hidden));
  byId('first').addEventListener('click', () => setMode('first'));
  byId('third').addEventListener('click', () => setMode('third'));
  window.addEventListener('pointerdown', (event) => {
    if (!settingsMenu.hidden && !settingsWrap.contains(event.target)) setSettingsOpen(false);
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape' && !settingsMenu.hidden) {
      setSettingsOpen(false);
      return;
    }
    if (paused || event.altKey || event.ctrlKey || event.metaKey) return;
    if (player.input(event.code, true)) {
      event.preventDefault();
      if (event.code !== 'ShiftLeft' && event.code !== 'ShiftRight') beginVisit();
    }
    if (event.repeat) return;
    if (event.code === 'KeyC') {
      event.preventDefault();
      ui.showCatalog();
    }
    if (event.code === 'KeyE' && target) {
      event.preventDefault();
      activateTarget(target);
    }
  });
  window.addEventListener('keyup', (event) => player.input(event.code, false));
  window.addEventListener('blur', () => player.setPaused(paused));

  for (const button of document.querySelectorAll('[data-move]')) {
    button.addEventListener('pointerdown', (event) => {
      button.setPointerCapture(event.pointerId);
      player.input(button.dataset.move, true);
      beginVisit();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, () => player.input(button.dataset.move, false));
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
  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  const preloadAvatar = () => player.avatar.load();
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(preloadAvatar, { timeout: 1500 });
  } else {
    window.setTimeout(preloadAvatar, 500);
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('view') === 'catalog') {
    const linkedProduct = PRODUCTS.find(({ id }) => id === params.get('product'));
    if (linkedProduct) ui.showProduct(linkedProduct);
    else ui.showCatalog();
  } else if (!params.has('notutorial')) {
    ui.showTutorial(false);
  }
  let previousTime = performance.now();
  let frame = 0;
  let nextAvatarShadow = 0;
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
    const { x: px, z: pz } = player.position;
    const insideNow = Math.abs(px) < STORE.width / 2 && pz < STORE.front && pz > STORE.back;
    if (insideNow) {
      cashier.update(dt, player.position);
      needsRender = true;
    }
    if (frame++ % 3 === 0 || renderOnResume) {
      const nextTarget = aimInteractable();
      if (!sameTarget(target, nextTarget)) {
        needsRender = true;
        target = nextTarget;
        inspect.hidden = !target;
        crosshair.classList.toggle('active', Boolean(target));
        if (target?.type === 'cashier') {
          inspectLabel.textContent = 'Tanya asisten';
          inspectProduct.textContent = cashier.name + ' / ' + cashier.role;
        } else if (target?.type === 'product') {
          inspectLabel.textContent = 'Periksa kamera';
          inspectProduct.textContent = target.product.brand + ' ' + target.product.name;
        }
      }
      const cashierIconVisible = insideNow && player.focusPoint.distanceToSquared(cashier.center) < 12 ** 2;
      if (cashier.icon.visible !== cashierIconVisible) needsRender = true;
      cashier.icon.visible = cashierIconVisible;
      cashier.icon.scale.setScalar(target?.type === 'cashier' ? 0.46 : 0.36);

      for (const display of displays) {
        const visible = insideNow && player.focusPoint.distanceToSquared(display.center) < 8.5 ** 2;
        if (display.icon.visible !== visible) needsRender = true;
        display.icon.visible = visible;
        display.icon.scale.setScalar(target?.type === 'product' && target.product === display.product ? 0.42 : 0.32);
      }
      renderOnResume = false;
    }
    const cameraMoved = !camera.position.equals(lastPosition) || !camera.quaternion.equals(lastOrientation);
    const avatarMoved = player.mode === 'third' && (cameraMoved || player.walkBlend > 0 || player.avatarChanged);
    const feedUpdated = surveillance.update(
      surveillanceView, time, dt, player.walkBlend > 0.05, insideNow && !player.glide,
    );
    if (needsRender || cameraMoved || avatarMoved || feedUpdated) {
      if (avatarMoved && time >= nextAvatarShadow) {
        renderer.shadowMap.needsUpdate = true;
        nextAvatarShadow = time + 80;
      }
      sky.position.copy(camera.position);
      renderer.render(scene, camera);
      lastPosition.copy(camera.position);
      lastOrientation.copy(camera.quaternion);
      needsRender = !insideNow && !player.glide && updateStorefrontReflection(renderer);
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
