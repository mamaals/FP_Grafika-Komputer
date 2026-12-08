import * as T from 'three';
import { START } from './config.js';
import { box, mesh, standard } from './world/geometry.js';

const eye = 1.69;
const radius = 0.32;
const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
const limit = T.MathUtils.clamp;

function part(parent, material, x, y, z, sx, sy, sz) {
  const item = mesh(parent, new T.SphereGeometry(1, 18, 12), material, x, y, z);
  item.scale.set(sx, sy, sz);
  return item;
}

function createAvatar() {
  const root = new T.Group();
  const jacket = standard('#263f4c', { roughness: 0.89 });
  const cloth = standard('#58727a', { roughness: 0.88 });
  const trousers = standard('#646252', { roughness: 0.95 });
  const shoe = standard('#2c3031', { roughness: 0.88 });
  const skin = standard('#b67c60', { roughness: 0.85 });
  part(root, jacket, 0, 1.16, 0, 0.243, 0.336, 0.133);
  part(root, trousers, 0, 0.9, 0, 0.198, 0.14, 0.12);
  part(root, skin, 0, 1.58, -0.013, 0.103, 0.132, 0.105);
  part(root, shoe, 0, 1.665, -0.005, 0.113, 0.07, 0.108);
  part(root, shoe, 0, 1.632, -0.09, 0.104, 0.023, 0.091);
  box(root, cloth, 0, 1.26, 0.129, 0.285, 0.28, 0.062);
  const limbs = [];
  for (const side of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(side * 0.215, 1.37, 0);
    arm.rotation.z = side * 0.12;
    root.add(arm);
    part(arm, jacket, 0, -0.16, 0, 0.075, 0.237, 0.077);
    part(arm, skin, 0, -0.398, 0, 0.051, 0.076, 0.045);
    const leg = new T.Group();
    leg.position.set(side * 0.104, 0.86, 0);
    root.add(leg);
    part(leg, trousers, 0, -0.36, 0, 0.09, 0.42, 0.095);
    part(leg, shoe, 0, -0.813, -0.044, 0.094, 0.061, 0.148);
    limbs.push({ side, arm, leg });
  }
  return { root, limbs };
}

export class Player {
  constructor(scene, canvas, camera, obstacles, onClick) {
    this.canvas = canvas;
    this.camera = camera;
    this.obstacles = obstacles;
    this.onClick = onClick;
    this.keys = new Set();
    this.position = new T.Vector3(...START.position);
    this.yaw = START.yaw;
    this.pitch = START.pitch;
    this.mode = 'first';
    this.walkTime = 0;
    this.walkBlend = 0;
    this.direction = new T.Vector3();
    this.velocity = new T.Vector3();
    this.viewRotation = new T.Euler(0, 0, 0, 'YXZ');
    this.focusPoint = new T.Vector3();
    this.cameraOffset = new T.Vector3();
    this.glide = null;
    this.avatar = createAvatar();
    this.avatar.root.visible = false;
    scene.add(this.avatar.root);
    this.camera.name = 'Showroom player camera';
    this.bindPointer();
    this.update(0);
  }

  bindPointer() {
    this.canvas.addEventListener('pointerdown', (event) => {
      if (this.paused || event.button !== 0 || this.pointer) return;
      this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0 };
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (this.paused || this.pointer?.id !== event.pointerId) return;
      const dx = event.clientX - this.pointer.x;
      const dy = event.clientY - this.pointer.y;
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      this.pointer.travel += Math.hypot(dx, dy);
      this.yaw -= dx * 0.0042;
      this.pitch = limit(this.pitch - dy * 0.0042, -1.18, 1.18);
      if (this.pointer.travel > 5) {
        this.glide = null;
        this.canvas.classList.add('dragging');
      }
    });
    this.canvas.addEventListener('pointerup', (event) => {
      if (this.pointer?.id !== event.pointerId) return;
      const distance = this.pointer.travel;
      this.pointer = null;
      this.canvas.classList.remove('dragging');
      if (distance < 6 && !this.paused) this.onClick(event.clientX, event.clientY);
    });
    const cancel = () => {
      this.pointer = null;
      this.canvas.classList.remove('dragging');
    };
    this.canvas.addEventListener('pointercancel', cancel);
    this.canvas.addEventListener('lostpointercapture', cancel);
  }

  input(code, pressed) {
    if (!movementKeys.has(code)) return false;
    if (pressed && !this.paused) {
      if (code !== 'ShiftLeft' && code !== 'ShiftRight') this.glide = null;
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
    return true;
  }

  setPaused(paused) {
    this.paused = paused;
    this.keys.clear();
    this.velocity.set(0, 0, 0);
    this.pointer = null;
    this.canvas.classList.remove('dragging');
  }

  setMode(mode) {
    this.mode = mode;
    this.avatar.root.visible = mode === 'third';
  }

  place(position, yaw, pitch = 0) {
    this.glide = null;
    this.position.set(...position);
    this.yaw = yaw;
    this.pitch = pitch;
    this.velocity.set(0, 0, 0);
    this.update(0);
  }

  glideTo(position, yaw, pitch = 0) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.place(position, yaw, pitch);
      return;
    }
    const target = new T.Vector3(...position);
    const distance = this.position.distanceTo(target);
    const deltaYaw = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    const duration = limit(0.45 + distance * 0.024, 0.45, 0.85);
    this.velocity.set(0, 0, 0);
    this.walkBlend = 0;
    this.glide = {
      elapsed: 0,
      duration,
      fromPos: this.position.clone(),
      toPos: target,
      fromYaw: this.yaw,
      toYaw: this.yaw + deltaYaw,
      fromPitch: this.pitch,
      toPitch: pitch,
    };
  }

  isBlocked(x, z, padding = radius, y = 0) {
    return this.obstacles.some((wall) => (
      wall.height > y &&
      x > wall.minX - padding && x < wall.maxX + padding &&
      z > wall.minZ - padding && z < wall.maxZ + padding
    ));
  }

  canSee(point) {
    const from = this.focusPoint;
    const steps = Math.ceil(from.distanceTo(point) / 0.15);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.isBlocked(T.MathUtils.lerp(from.x, point.x, t), T.MathUtils.lerp(from.z, point.z, t), 0,
        T.MathUtils.lerp(from.y, point.y, t))) return false;
    }
    return true;
  }

  move(dt) {
    const forward = Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')) - Number(this.keys.has('KeyS') || this.keys.has('ArrowDown'));
    const side = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'));
    const turn = Number(this.keys.has('ArrowLeft')) - Number(this.keys.has('ArrowRight'));
    this.yaw += turn * dt * 1.75;
    const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 5.8 : 3.25;
    this.direction.set(side, 0, -forward).normalize().multiplyScalar(speed).applyAxisAngle(T.Object3D.DEFAULT_UP, this.yaw);
    this.velocity.lerp(this.direction, 1 - Math.exp(-dt * 13));
    if (!forward && !side && this.velocity.lengthSq() < 0.000025) this.velocity.set(0, 0, 0);
    const newX = limit(this.position.x + this.velocity.x * dt, -17.6, 17.6);
    const newZ = limit(this.position.z + this.velocity.z * dt, -13.2, 23.45);
    if (!this.isBlocked(newX, this.position.z)) this.position.x = newX;
    if (!this.isBlocked(this.position.x, newZ)) this.position.z = newZ;
    this.walkBlend = T.MathUtils.damp(this.walkBlend, Math.min(1, this.velocity.length() / 2.6), 10, dt);
    if (this.walkBlend < 0.005 && this.velocity.lengthSq() === 0) this.walkBlend = 0;
    this.walkTime += dt * (5.2 + this.velocity.length() * 1.4);
  }

  update(dt) {
    if (this.paused && dt) return;
    if (this.glide && dt) {
      this.glide.elapsed += dt;
      const raw = Math.min(1, this.glide.elapsed / this.glide.duration);
      const ease = raw < 0.5 ? 4 * raw * raw * raw : 1 - ((-2 * raw + 2) ** 3) / 2;
      this.position.lerpVectors(this.glide.fromPos, this.glide.toPos, ease);
      this.yaw = T.MathUtils.lerp(this.glide.fromYaw, this.glide.toYaw, ease);
      this.pitch = T.MathUtils.lerp(this.glide.fromPitch, this.glide.toPitch, ease);
      if (raw >= 1) this.glide = null;
    } else {
      this.move(dt);
    }
    const thirdPerson = this.mode === 'third';
    const bob = Math.sin(this.walkTime * 2) * this.walkBlend * 0.022;
    this.viewRotation.set(this.pitch, this.yaw, 0);
    this.focusPoint.copy(this.position).y += eye;
    this.camera.position.copy(this.focusPoint);
    this.camera.quaternion.setFromEuler(this.viewRotation);
    if (thirdPerson) {
      this.cameraOffset.set(0.72, 0.51, 3.03).applyEuler(this.viewRotation);
      const check = new T.Vector3();
      let distance = 1;
      for (let i = 1; i <= 20; i++) {
        check.copy(this.focusPoint).addScaledVector(this.cameraOffset, i / 20);
        if (this.isBlocked(check.x, check.z, 0.13, check.y)) {
          distance = (i - 1) / 20;
          break;
        }
      }
      this.camera.position.addScaledVector(this.cameraOffset, distance);
      this.avatar.root.visible = distance > 0.34;
      this.avatar.root.position.copy(this.position).y += 0.068;
      this.avatar.root.rotation.y = this.yaw;
      for (const { side, arm, leg } of this.avatar.limbs) {
        const swing = side * Math.sin(this.walkTime) * this.walkBlend;
        leg.rotation.x = swing * 0.65;
        arm.rotation.x = -swing * 0.49;
      }
    } else {
      this.camera.position.y += bob;
      this.avatar.root.visible = false;
    }
    this.camera.updateMatrixWorld();
  }
}
