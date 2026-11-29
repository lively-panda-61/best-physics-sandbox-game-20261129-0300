// Wreckwright materials: one job — draw one part so its material reads at a
// glance (wood grain, steel rivets, stone cracks) and tint it by strain.
import { MATERIALS } from './config.js';

export function strainTint(c, strain, base) {
  if (strain < 0.5) return base;
  const t = Math.min(1, (strain - 0.5) / 0.5);
  return mixColor(base, '#d84a2a', t * 0.45);
}

export function mixColor(hex, other, t) {
  const a = parseHex(hex);
  const b = parseHex(other);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function parseHex(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function beamPath(ctx, a, b, width) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (width / 2);
  const ny = (dx / len) * (width / 2);
  ctx.beginPath();
  ctx.moveTo(a.x + nx, a.y + ny);
  ctx.lineTo(b.x + nx, b.y + ny);
  ctx.lineTo(b.x - nx, b.y - ny);
  ctx.lineTo(a.x - nx, a.y - ny);
  ctx.closePath();
}

export function drawBeam(ctx, a, b, material, strain) {
  const mat = MATERIALS[material] || MATERIALS.wood;
  const width = material === 'steel' ? 9 : 12;
  beamPath(ctx, a, b, width);
  ctx.fillStyle = strainTint(0, strain, mat.fill);
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  ctx.strokeStyle = mat.light;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x + ux * 6 - uy * 2, a.y + uy * 6 + ux * 2);
  ctx.lineTo(b.x - ux * 6 - uy * 2, b.y - uy * 6 + ux * 2);
  ctx.stroke();
  if (material === 'steel') {
    ctx.fillStyle = mat.dark;
    for (const t of [0.25, 0.5, 0.75]) {
      ctx.beginPath();
      ctx.arc(a.x + dx * t, a.y + dy * t, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawBox(ctx, corners, material, strain) {
  const mat = MATERIALS[material] || MATERIALS.stone;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fillStyle = strainTint(0, strain, mat.fill);
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = mat.light;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  ctx.lineTo(corners[1].x, corners[1].y);
  ctx.stroke();
  if (material === 'stone') {
    const cx = (corners[0].x + corners[2].x) / 2;
    const cy = (corners[0].y + corners[2].y) / 2;
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 4);
    ctx.lineTo(cx + 2, cy + 1);
    ctx.lineTo(cx + 7, cy + 6);
    ctx.stroke();
  }
}

export function drawBall(ctx, p, material, label) {
  const mat = MATERIALS[material] || MATERIALS.rubber;
  const g = ctx.createRadialGradient(p.x - p.radius * 0.3, p.y - p.radius * 0.3, p.radius * 0.2, p.x, p.y, p.radius);
  g.addColorStop(0, mat.light);
  g.addColorStop(1, mat.dark);
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (label) {
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(10, p.radius * 0.7)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, p.x, p.y + 1);
  }
}

export function drawWheel(ctx, center, r, angle, material) {
  const mat = MATERIALS[material] || MATERIALS.rubber;
  ctx.beginPath();
  ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
  ctx.fillStyle = mat.fill;
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = mat.light;
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = angle + (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x + Math.cos(a) * (r - 2), center.y + Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(center.x, center.y, Math.max(4, r * 0.28), 0, Math.PI * 2);
  ctx.fillStyle = '#c3cedb';
  ctx.fill();
  ctx.strokeStyle = '#5b6673';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawRope(ctx, a, b) {
  ctx.strokeStyle = MATERIALS.rope.fill;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 + Math.hypot(b.x - a.x, b.y - a.y) * 0.04;
  ctx.quadraticCurveTo(mx, my, b.x, b.y);
  ctx.stroke();
}

export function drawSpring(ctx, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const coils = 7;
  ctx.strokeStyle = MATERIALS.spring.fill;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < coils; i++) {
    const t = i / coils;
    const off = i % 2 === 0 ? 7 : -7;
    ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

export function drawBomb(ctx, p, fuse) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#22242a';
  ctx.fill();
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x - p.radius * 0.35, p.y - p.radius * 0.35, p.radius * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#3a3d46';
  ctx.fill();
  const blink = fuse < 0.5 ? (Math.floor(fuse * 12) % 2 === 0 ? '#ffdf3d' : '#ff2e1f') : '#ffdf3d';
  ctx.beginPath();
  ctx.arc(p.x, p.y - p.radius - 4, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = blink;
  ctx.fill();
}
