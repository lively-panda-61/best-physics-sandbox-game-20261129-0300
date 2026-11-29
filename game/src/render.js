// Wreckwright render: one job — draw the whole scene on the canvas: sky,
// terrain, every part with its material, effects, toolbar, HUD and menus.
import { VIEW_WIDTH, VIEW_HEIGHT, TOOLBAR_HEIGHT, TOOLS, MISSIONS } from './config.js';
import { drawBeam, drawBox, drawBall, drawWheel, drawRope, drawSpring, drawBomb } from './materials.js';
import { partStrain, missionObjective } from './world.js';

export function drawGame(ctx, game, input, ui) {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawSky(ctx, game);
  drawTerrain(ctx, game);
  drawFlags(ctx, game);
  drawCannon(ctx, game);
  drawParts(ctx, game);
  drawFx(ctx, game);
  drawDragPreview(ctx, game, input);
  ctx.restore();
  if (game.state === 'menu') drawMenu(ctx, game, ui);
  else {
    drawTopBar(ctx, game, ui);
    drawToolbar(ctx, game, input);
    if (game.state === 'won') drawEndCard(ctx, game, true);
    else if (game.state === 'lost') drawEndCard(ctx, game, false);
    else if (ui.help) drawHelp(ctx);
  }
}

function drawSky(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  g.addColorStop(0, '#7ec3e8');
  g.addColorStop(0.55, '#a8d8ef');
  g.addColorStop(1, '#e8f3d8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.beginPath();
  ctx.arc(1120, 90, 46, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3b0';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1120, 90, 58, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,243,176,0.5)';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 263 + 120 + game.seed) % 1250) + 10;
    const cy = 60 + (i % 3) * 46;
    cloud(ctx, cx, cy, 46 + (i % 2) * 18);
  }
  ctx.fillStyle = '#9db98a';
  ctx.beginPath();
  ctx.moveTo(0, 640);
  ctx.quadraticCurveTo(320, 560, 640, 620);
  ctx.quadraticCurveTo(960, 680, 1280, 600);
  ctx.lineTo(1280, VIEW_HEIGHT);
  ctx.lineTo(0, VIEW_HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, w) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.32, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.45, y + 6, w * 0.55, w * 0.26, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.45, y + 6, w * 0.55, w * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTerrain(ctx, game) {
  for (const seg of game.world.ground) {
    ctx.strokeStyle = '#6d4c2f';
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1 + 8);
    ctx.lineTo(seg.x2, seg.y2 + 8);
    ctx.stroke();
    ctx.strokeStyle = '#79a85b';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1 - 5);
    ctx.lineTo(seg.x2, seg.y2 - 5);
    ctx.stroke();
  }
}

function drawFlags(ctx, game) {
  for (const f of game.flags) {
    ctx.strokeStyle = '#3a3d46';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x, f.y - 64);
    ctx.stroke();
    ctx.fillStyle = '#e8483f';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 64);
    ctx.lineTo(f.x + 44, f.y - 52);
    ctx.lineTo(f.x, f.y - 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(f.label, f.x - 52, f.y - 72);
  }
}

function drawCannon(ctx, game) {
  const c = game.cannon;
  if (!c) return;
  ctx.save();
  ctx.translate(c.x, c.y - 14);
  ctx.rotate(c.angle);
  ctx.fillStyle = '#5b6673';
  ctx.fillRect(0, -11, 62, 22);
  ctx.fillStyle = '#3a3d46';
  ctx.fillRect(52, -13, 12, 26);
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`BALLS ${game.ballsLeft}`, c.x + 10, c.y - 46);
}

function drawParts(ctx, game) {
  for (const part of game.parts) {
    if (part.kind === 'beam') {
      const ps = part.particles;
      for (let i = 0; i < ps.length - 1; i++) {
        drawBeam(ctx, ps[i], ps[i + 1], part.material, partStrain(part));
      }
    } else if (part.kind === 'box') {
      drawBox(ctx, part.particles, part.material, partStrain(part));
    } else if (part.kind === 'ball') {
      drawBall(ctx, part.particles[0], part.material, part.material === 'steel' ? '●' : '');
    } else if (part.kind === 'wheel') {
      drawWheel(ctx, part.center, part.r, part.angle, part.material);
    } else if (part.kind === 'rope') {
      drawRope(ctx, part.particles[0], part.particles[1]);
    } else if (part.kind === 'spring') {
      drawSpring(ctx, part.particles[0], part.particles[1]);
    } else if (part.kind === 'bomb') {
      drawBomb(ctx, part.p, part.fuse);
    } else if (part.kind === 'cart') {
      drawBox(ctx, part.chassis.particles, 'steel', partStrain(part.chassis));
      for (const w of part.wheels) drawWheel(ctx, w.center, w.r, w.angle, 'rubber');
    } else if (part.kind === 'cannon') {
      drawBox(ctx, part.particles.slice(0, 4), 'steel', 0);
    }
  }
}

function drawFx(ctx, game) {
  for (const f of game.fx) {
    const t = 1 - f.age / f.life;
    ctx.globalAlpha = Math.max(0, t);
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size * (f.kind === 'dust' ? 1 + f.age : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDragPreview(ctx, game, input) {
  if (!input.dragStart || !input.mouse.down) return;
  const s = input.dragStart;
  const m = input.mouse;
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(20,20,30,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(m.x, m.y);
  ctx.stroke();
  ctx.restore();
  const len = Math.hypot(m.x - s.x, m.y - s.y);
  ctx.fillStyle = '#14141e';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(len)} px`, m.x + 12, m.y - 10);
}

function drawTopBar(ctx, game, ui) {
  ctx.fillStyle = 'rgba(20,20,30,0.82)';
  ctx.fillRect(0, 0, VIEW_WIDTH, 44);
  const mission = MISSIONS.find((m) => m.id === game.missionId);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`WRECKWRIGHT · ${mission.name}`, 14, 22);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.textAlign = 'center';
  ctx.fillText(missionObjective(game), VIEW_WIDTH / 2, 22);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${game.score}   TIME ${Math.floor(game.elapsed)}s   BUILT ${game.builtCount}`, VIEW_WIDTH - 14, 22);
  if (game.missionId === 'bridge' && !game.goPressed && game.state === 'play') {
    drawButton(ctx, VIEW_WIDTH - 320, 56, 120, 36, '#2fae4e', '#fff', '▶  GO!  (G)');
    ui.goButton = { x: VIEW_WIDTH - 320, y: 56, w: 120, h: 36 };
  } else {
    ui.goButton = null;
  }
  ctx.textBaseline = 'alphabetic';
}

function drawButton(ctx, x, y, w, h, bg, fg, label) {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawToolbar(ctx, game, input) {
  const y0 = VIEW_HEIGHT - TOOLBAR_HEIGHT;
  ctx.fillStyle = 'rgba(20,20,30,0.88)';
  ctx.fillRect(0, y0, VIEW_WIDTH, TOOLBAR_HEIGHT);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(0, y0, VIEW_WIDTH, 1);
  const btnW = 100;
  TOOLS.forEach((tool, i) => {
    const x = 8 + i * btnW;
    const y = y0 + 8;
    const selected = input.tool === tool.id;
    ctx.fillStyle = selected ? '#ffd76a' : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, btnW - 8, TOOLBAR_HEIGHT - 16, 8);
    ctx.fill();
    drawToolIcon(ctx, tool.id, x + (btnW - 8) / 2, y + 22);
    ctx.fillStyle = selected ? '#14141e' : '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tool.label, x + (btnW - 8) / 2, y + 46);
    ctx.fillStyle = selected ? '#5b4a00' : 'rgba(255,255,255,0.55)';
    ctx.font = '11px sans-serif';
    ctx.fillText(`[${tool.key}]`, x + (btnW - 8) / 2, y + 60 - 6);
  });
  const hx = 8 + TOOLS.length * btnW + 8;
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Drag to build · Grab to fling · SPACE fires', hx, y0 + 30);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('Wood snaps under strain — steel holds.', hx, y0 + 52);
}

function drawToolIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#14141e';
  ctx.fillStyle = '#14141e';
  ctx.lineWidth = 3;
  if (id === 'grab') {
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 14);
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
  } else if (id === 'wood' || id === 'steel') {
    ctx.strokeStyle = id === 'wood' ? '#b07a3e' : '#8d99a8';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-13, 10);
    ctx.lineTo(13, -10);
    ctx.stroke();
  } else if (id === 'ball') {
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'wheel') {
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(0, 0);
    ctx.lineTo(-7, 7);
    ctx.stroke();
  } else if (id === 'crate') {
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.beginPath();
    ctx.moveTo(-11, -11);
    ctx.lineTo(11, 11);
    ctx.moveTo(11, -11);
    ctx.lineTo(-11, 11);
    ctx.stroke();
  } else if (id === 'rope') {
    ctx.beginPath();
    ctx.moveTo(-13, -8);
    ctx.quadraticCurveTo(0, 12, 13, -8);
    ctx.stroke();
  } else if (id === 'spring') {
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-2, 8);
    ctx.lineTo(3, -8);
    ctx.lineTo(8, 8);
    ctx.lineTo(13, 0);
    ctx.stroke();
  } else if (id === 'bomb') {
    ctx.beginPath();
    ctx.arc(0, 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffdf3d';
    ctx.beginPath();
    ctx.arc(6, -10, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'erase') {
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(10, 10);
    ctx.moveTo(10, -10);
    ctx.lineTo(-10, 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMenu(ctx, game, ui) {
  ctx.fillStyle = 'rgba(12,16,28,0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('WRECKWRIGHT', VIEW_WIDTH / 2, 170);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Build it. Break it. Drive it.', VIEW_WIDTH / 2, 214);
  ctx.fillStyle = '#fff';
  ctx.font = '17px sans-serif';
  ctx.fillText('A physics sandbox: beams, wheels, ropes and bombs — all simulated live.', VIEW_WIDTH / 2, 250);
  ui.menuButtons = [];
  MISSIONS.forEach((m, i) => {
    const y = 310 + i * 78;
    const x = VIEW_WIDTH / 2 - 260;
    const w = 520;
    const h = 62;
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.fillStyle = '#14141e';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(m.name, x + 22, y + 27);
    ctx.fillStyle = '#5b6673';
    ctx.font = '15px sans-serif';
    ctx.fillText(m.blurb, x + 22, y + 49);
    ctx.fillStyle = '#2fae4e';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('▶', x + w - 22, y + 32);
    ui.menuButtons.push({ x, y, w, h, mission: m.id });
  });
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Mouse builds · Keys 1-0 pick tools · A / D drives · SPACE fires the cannon · R restarts', VIEW_WIDTH / 2, 660);
  ctx.fillText('Original game built for the make.fun physics sandbox bounty.', VIEW_WIDTH / 2, 686);
}

function drawEndCard(ctx, game, won) {
  ctx.fillStyle = 'rgba(12,16,28,0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const cx = VIEW_WIDTH / 2;
  const cy = VIEW_HEIGHT / 2 - 40;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.roundRect(cx - 260, cy - 110, 520, 230, 16);
  ctx.fill();
  ctx.fillStyle = won ? '#2fae4e' : '#e8483f';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'MISSION COMPLETE!' : 'OUT OF BALLS', cx, cy - 48);
  if (won) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('★'.repeat(game.stars) + '☆'.repeat(3 - game.stars), cx, cy + 2);
  }
  ctx.fillStyle = '#14141e';
  ctx.font = '18px sans-serif';
  ctx.fillText(`Score ${game.score}  ·  Time ${Math.floor(game.elapsed)}s  ·  Built ${game.builtCount} parts`, cx, cy + 42);
  ctx.fillStyle = '#5b6673';
  ctx.font = '15px sans-serif';
  ctx.fillText('Click to play again, or press R for another mission from the menu.', cx, cy + 76);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(12,16,28,0.72)';
  ctx.fillRect(180, 120, VIEW_WIDTH - 360, 420);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('How to play', VIEW_WIDTH / 2, 164);
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    '1  Grab — drag any part, fling it, pull a structure apart.',
    '2  Wood beam — drag between two points. Long beams bend and snap.',
    '3  Steel beam — heavy and strong, holds much more strain.',
    '4  Ball / 5  Wheel / 6  Crate — click to drop one in.',
    '7  Rope — drag between two parts to tie them together.',
    '8  Spring — drag between two parts; it pulls and bounces.',
    '9  Bomb — click to plant; it blows up after a short fuse.',
    '0  Erase — click a part to remove it.',
    '',
    'A / D — drive your cart. SPACE — fire the cannon. G — GO!',
    'R — restart the mission. H — close this help. M — mute.',
    'Red glow on a beam means it is about to snap. Build triangles!',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, 220, 200 + i * 26);
  });
}
