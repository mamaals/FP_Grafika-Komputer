import * as T from 'three';

export const standard = (color, options = {}) => new T.MeshStandardMaterial({ color, ...options });

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const item = new T.Mesh(geometry, material);
  item.position.set(x, y, z);
  item.castShadow = shadow;
  item.receiveShadow = shadow;
  parent.add(item);
  return item;
}

export function box(parent, material, x, y, z, w, h, d, shadow = true) {
  return mesh(parent, new T.BoxGeometry(w, h, d), material, x, y, z, shadow);
}

export function pane(parent, material, x, y, z, width, height, yaw = 0) {
  const glass = mesh(parent, new T.PlaneGeometry(width, height), material, x, y, z, false);
  glass.rotation.y = yaw;
  return glass;
}

export function cylinder(parent, material, x, y, z, top, bottom, height, segments = 20) {
  return mesh(parent, new T.CylinderGeometry(top, bottom, height, segments), material, x, y, z);
}

export function beam(parent, material, from, to, thickness = 0.06, depth = thickness) {
  const a = new T.Vector3(...from);
  const b = new T.Vector3(...to);
  const direction = b.clone().sub(a);
  const center = a.addScaledVector(direction, 0.5);
  const item = box(parent, material, ...center, thickness, direction.length(), depth);
  item.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, direction.normalize());
  return item;
}

export function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function makeCanvas(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  return canvas;
}

export function canvasTexture(width, height, draw) {
  const texture = new T.CanvasTexture(makeCanvas(width, height, draw));
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function sign(parent, width, height, position, texture, options = {}) {
  const material = new T.MeshBasicMaterial({ map: texture, side: T.FrontSide, ...options });
  return mesh(parent, new T.PlaneGeometry(width, height), material, ...position, false);
}

export function collisionBox(list, x, z, width, depth, height = 4) {
  list.push({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2, height });
}
