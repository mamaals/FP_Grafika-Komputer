import { canvasTexture } from './geometry.js';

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

export function storefrontTexture() {
  return canvasTexture(2048, 320, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, '#16293e');
    gradient.addColorStop(0.66, '#15466f');
    gradient.addColorStop(1, '#102136');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3d79a3';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(1050 + i * 55, h);
      ctx.lineTo(1290 + i * 53, 115);
      ctx.lineTo(w, 115);
      ctx.stroke();
    }
    ctx.fillStyle = '#eaf0eb';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(414, 0);
    ctx.lineTo(370, h);
    ctx.lineTo(0, h);
    ctx.fill();
    paintCamera(ctx, 155, 30, 150, '#143555');
    ctx.fillStyle = '#143555';
    ctx.font = 'bold 31px Arial';
    ctx.fillText('PRO-VISION', 145, 225, 205);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 116px Arial';
    ctx.fillText('PRO-VISION CCTV', 440, 164, 1000);
    ctx.fillStyle = '#d9eaf1';
    ctx.font = '46px Arial';
    ctx.fillText('Solusi Keamanan Terpercaya & Berkualitas', 440, 244, 1000);
    ctx.fillStyle = '#8ed8ec';
    ctx.font = 'bold 32px Arial';
    ctx.fillText('IP & ANALOG', 1510, 151, 360);
    ctx.fillText('INSTALASI CCTV', 1510, 204, 360);
    ctx.fillRect(405, 293, 1465, 8);
  });
}

export function partnersTexture() {
  return canvasTexture(1120, 288, (ctx, w, h) => {
    ctx.fillStyle = '#f3eee4';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1684bd';
    ctx.fillRect(0, 0, 560, 238);
    ctx.fillStyle = '#c02f36';
    ctx.fillRect(560, 0, 560, 238);
    ctx.fillStyle = '#f8f4ed';
    ctx.textAlign = 'center';
    ctx.font = 'bold 90px Arial';
    ctx.fillText('HiLook', 280, 147);
    ctx.font = 'italic 900 76px Arial';
    ctx.fillText('HIKVISION', 836, 147);
    ctx.font = 'bold 23px Arial';
    ctx.fillStyle = '#812d32';
    ctx.fillText('PRO-VISION BY PJM CCTV', 560, 272);
  });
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
