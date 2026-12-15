import * as T from 'three';
import { canvasTexture, mesh } from './geometry.js';

export function paintCamera(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.roundRect(9, 27, 72, 37, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(59, 45, 10, 0, Math.PI * 2);
  ctx.moveTo(22, 65);
  ctx.lineTo(22, 79);
  ctx.lineTo(8, 79);
  ctx.stroke();
  ctx.restore();
}

// Pixel corners of each sign in storefront-photo.webp, clockwise from top left.
const BANNER_CORNERS = [[38, 526], [1580, 546], [1599, 756], [3, 736]];
const PARTNERS_CORNERS = [[690, 298], [1561, 306], [1585, 510], [685, 490]];

function photoSign(parent, position, width, height, texture, corners) {
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  const geometry = new T.PlaneGeometry(width, height, 24, 8);
  const uv = geometry.getAttribute('uv');
  const lerp = T.MathUtils.lerp;

  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = 1 - uv.getY(i);
    const x = lerp(lerp(topLeft[0], topRight[0], u), lerp(bottomLeft[0], bottomRight[0], u), v);
    const y = lerp(lerp(topLeft[1], topRight[1], u), lerp(bottomLeft[1], bottomRight[1], u), v);
    uv.setXY(i, x / 1600, 1 - y / 1200);
  }

  const material = new T.MeshBasicMaterial({ map: texture, toneMapped: false });
  mesh(parent, geometry, material, ...position, false);
}

export async function loadStorefrontTexture() {
  const url = `${import.meta.env.BASE_URL}brand/storefront-photo.webp`;
  try {
    return await new T.TextureLoader().loadAsync(url);
  } catch (error) {
    console.warn('Storefront photo unavailable, using text signs', error);
    return canvasTexture(1600, 1200, (ctx) => {
      ctx.fillStyle = '#19334c';
      ctx.fillRect(0, 0, 1600, 1200);
      ctx.fillStyle = '#f5f5ee';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 94px Arial';
      ctx.fillText('PRO-VISION CCTV', 800, 613);
      ctx.font = 'bold 48px Arial';
      ctx.fillText('WA 082137369597', 800, 703);
      ctx.font = 'bold 65px Arial';
      ctx.fillText('HiLook  /  HIKVISION', 1130, 400);
    });
  }
}

export function addStorefrontSigns(parent, { width, gate }, texture) {
  texture ??= new T.TextureLoader().load(`${import.meta.env.BASE_URL}brand/storefront-photo.webp`);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  // Match the 0.62 m left trim of the fascia backing board so the left pillar remains cleanly exposed for CCTV DEPAN.
  const bannerTrimLeft = 0.62;
  const bannerWidth = width + 0.05 - bannerTrimLeft;
  photoSign(parent, [bannerTrimLeft / 2, 2.99, gate + 0.331], bannerWidth, 1.08, texture, BANNER_CORNERS);
  photoSign(parent, [2.43, 4.43, gate + 0.187], 8.1, 1.43, texture, PARTNERS_CORNERS);
}

export function textTexture(title, subtitle = '', { background = '#19334c', accent = '#bce3eb', align = 'left' } = {}) {
  return canvasTexture(768, 256, (ctx, w, h) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 10, h);
    ctx.textAlign = align;
    const x = align === 'center' ? w / 2 : 42;
    ctx.fillStyle = '#f5f5ee';
    ctx.font = 'bold 65px Arial';
    ctx.fillText(title, x, subtitle ? 117 : 153, w - 72);
    if (subtitle) {
      ctx.fillStyle = accent;
      ctx.font = '32px Arial';
      ctx.fillText(subtitle, x, 182, w - 72);
    }
  });
}
