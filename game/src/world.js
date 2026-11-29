// Wreckwright world: one job — the game state, part builders, terrain,
// missions, bombs and scoring. Physics lives in physics.js, drawing in render.js.
import {
  createWorld,
  addParticle,
  addStick,
  addSpring,
  addRope,
  addGroundSegment,
  removeParticle,
  removeConstraint,
  constraintStrain,
  step,
} from './physics.js';
import { MATERIALS, VIEW_WIDTH, VIEW_HEIGHT, GROUND_Y, FIXED_DT, mulberry32 } from './config.js';

export function createGame(missionId = 'bridge', seed = 20261129) {
  const world = createWorld({ width: VIEW_WIDTH, height: VIEW_HEIGHT, gravity: 900 });
  const game = {
    world,
    missionId,
    seed,
    rng: mulberry32(seed),
    parts: [],
    fx: [],
    terrain: [],
    flags: [],
    cannon: null,
    cart: null,
    launcher: null,
    score: 0,
    stars: 0,
    ballsLeft: 0,
    state: 'menu',
    message: '',
    messageUntil: 0,
    elapsed: 0,
    builtCount: 0,
    brokenCount: 0,
    goPressed: false,
    winChecked: false,
    drive: 0,
    shake: 0,
  };
  world.onBreak = (c) => onConstraintBreak(game, c);
  loadMission(game, missionId);
  return game;
}

function onConstraintBreak(game, c) {
  game.brokenCount++;
  const mx = (c.a.x + c.b.x) / 2;
  const my = (c.a.y + c.b.y) / 2;
  spawnDust(game, mx, my, 8, '#b07a3e');
  game.shake = Math.min(6, game.shake + 1.5);
}

export function spawnDust(game, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = game.rng() * Math.PI * 2;
    const sp = 20 + game.rng() * 90;
    game.fx.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 40,
      life: 0.5 + game.rng() * 0.5,
      age: 0,
      size: 2 + game.rng() * 4,
      color,
      kind: 'dust',
    });
  }
}

export function spawnBurst(game, x, y) {
  for (let i = 0; i < 40; i++) {
    const a = game.rng() * Math.PI * 2;
    const sp = 80 + game.rng() * 340;
    game.fx.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.5 + game.rng() * 0.6,
      age: 0,
      size: 4 + game.rng() * 8,
      color: ['#ffdf3d', '#ff7a1f', '#ff2e1f', '#5b5650'][i % 4],
      kind: 'burst',
    });
  }
  game.shake = 10;
}

function registerPart(game, part) {
  game.parts.push(part);
  return part;
}

export function makeBeam(game, x1, y1, x2, y2, material = 'wood') {
  const mat = MATERIALS[material];
  const len = Math.hypot(x2 - x1, y2 - y1);
  const world = game.world;
  const particles = [];
  const constraints = [];
  if (len > 170) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const a = addParticle(world, x1, y1, { radius: 5, mass: mat.density });
    const m = addParticle(world, mx, my, { radius: 5, mass: mat.density });
    const b = addParticle(world, x2, y2, { radius: 5, mass: mat.density });
    particles.push(a, m, b);
    constraints.push(addStick(world, a, m, { stiffness: 1, breakStrain: mat.breakStrain, material }));
    constraints.push(addStick(world, m, b, { stiffness: 1, breakStrain: mat.breakStrain, material }));
  } else {
    const a = addParticle(world, x1, y1, { radius: 5, mass: mat.density });
    const b = addParticle(world, x2, y2, { radius: 5, mass: mat.density });
    particles.push(a, b);
    constraints.push(addStick(world, a, b, { stiffness: 1, breakStrain: mat.breakStrain, material }));
  }
  const part = { kind: 'beam', material, particles, constraints };
  return registerPart(game, part);
}

export function makeBeamChain(game, points, material = 'wood') {
  const mat = MATERIALS[material];
  const world = game.world;
  const particles = points.map(([x, y]) => addParticle(world, x, y, { radius: 5, mass: mat.density }));
  const constraints = [];
  for (let i = 0; i < particles.length - 1; i++) {
    constraints.push(addStick(world, particles[i], particles[i + 1], { stiffness: 1, breakStrain: mat.breakStrain, material }));
  }
  return registerPart(game, { kind: 'beam', material, particles, constraints });
}

export function makeBox(game, cx, cy, w, h, material = 'stone') {
  const mat = MATERIALS[material];
  const world = game.world;
  const hw = w / 2;
  const hh = h / 2;
  const tl = addParticle(world, cx - hw, cy - hh, { radius: 5, mass: mat.density });
  const tr = addParticle(world, cx + hw, cy - hh, { radius: 5, mass: mat.density });
  const br = addParticle(world, cx + hw, cy + hh, { radius: 5, mass: mat.density });
  const bl = addParticle(world, cx - hw, cy + hh, { radius: 5, mass: mat.density });
  const particles = [tl, tr, br, bl];
  const constraints = [
    addStick(world, tl, tr, { stiffness: 1, breakStrain: mat.breakStrain, material }),
    addStick(world, tr, br, { stiffness: 1, breakStrain: mat.breakStrain, material }),
    addStick(world, br, bl, { stiffness: 1, breakStrain: mat.breakStrain, material }),
    addStick(world, bl, tl, { stiffness: 1, breakStrain: mat.breakStrain, material }),
    addStick(world, tl, br, { stiffness: 1, breakStrain: mat.breakStrain, material }),
    addStick(world, tr, bl, { stiffness: 1, breakStrain: mat.breakStrain, material }),
  ];
  return registerPart(game, { kind: 'box', material, particles, constraints, w, h });
}

export function makeBall(game, x, y, r = 14, material = 'rubber') {
  const mat = MATERIALS[material];
  const p = addParticle(game.world, x, y, { radius: r, mass: mat.density * (r / 14) });
  return registerPart(game, { kind: 'ball', material, particles: [p], constraints: [], r });
}

export function makeWheel(game, cx, cy, r = 22, motor = false) {
  // A wheel is one solid particle: its radius is the tyre. A verlet wheel
  // built from a centre plus eight rim particles looks right but rolls like
  // an eight-sided polygon — every rim particle that hits the ground shoves
  // the axle up through its spokes, so a driven cart bounces itself apart.
  // The spokes are drawn from the wheel's own angle, which advances as the
  // wheel rolls, so it still reads as a spinning wheel.
  const center = addParticle(game.world, cx, cy, { radius: r, mass: 1.6 });
  return registerPart(game, { kind: 'wheel', material: 'rubber', particles: [center], constraints: [], center, rim: [], r, motor, angle: 0 });
}

export function makeBomb(game, x, y) {
  const p = addParticle(game.world, x, y, { radius: 13, mass: 1.5 });
  return registerPart(game, { kind: 'bomb', material: 'rubber', particles: [p], constraints: [], fuse: 1.6, p });
}

export function makeRopeBetween(game, a, b) {
  const c = addRope(game.world, a, b, {});
  return registerPart(game, { kind: 'rope', material: 'rope', particles: [a, b], constraints: [c] });
}

export function makeSpringBetween(game, a, b) {
  const c = addSpring(game.world, a, b, { restLength: Math.hypot(b.x - a.x, b.y - a.y) * 0.7, stiffness: 0.25 });
  return registerPart(game, { kind: 'spring', material: 'spring', particles: [a, b], constraints: [c] });
}

export function makeCart(game, x, y) {
  // The chassis rides high above the wheels: a wheel is a solid circle of
  // radius 20, and the box's diagonals pass right through the space a low
  // chassis leaves for it — the diagonal then shoves the wheel through the
  // floor in a single step. Riding 36 up leaves the diagonals clear.
  const chassis = makeBox(game, x, y - 36, 96, 26, 'steel');
  const w1 = makeWheel(game, x - 30, y + 8, 20, true);
  const w2 = makeWheel(game, x + 30, y + 8, 20, true);
  const world = game.world;
  // Two links per wheel: one link per wheel leaves the chassis free to
  // swing down beside the wheels on its pendulum arc. A second link from
  // the top corner triangulates each side, so the chassis stays put.
  const links = [
    addStick(world, chassis.particles[3], w1.center, { stiffness: 1, breakStrain: 0.6, material: 'steel' }),
    addStick(world, chassis.particles[2], w2.center, { stiffness: 1, breakStrain: 0.6, material: 'steel' }),
    addStick(world, chassis.particles[0], w1.center, { stiffness: 1, breakStrain: 0.6, material: 'steel' }),
    addStick(world, chassis.particles[1], w2.center, { stiffness: 1, breakStrain: 0.6, material: 'steel' }),
  ];
  const cart = { kind: 'cart', material: 'wood', particles: [...chassis.particles, ...w1.particles, ...w2.particles], constraints: links, chassis, wheels: [w1, w2] };
  game.parts.push(cart);
  game.cart = cart;
  return cart;
}

export function makeTower(game, x, baseY, rows = 5, cols = 3) {
  const blocks = [];
  const bw = 46;
  const bh = 30;
  for (let r = 0; r < rows; r++) {
    const y = baseY - bh / 2 - r * bh;
    const offset = r % 2 === 0 ? 0 : bw / 2;
    for (let c = 0; c < cols; c++) {
      const bx = x + (c - (cols - 1) / 2) * bw + offset;
      if (bx < 60 || bx > VIEW_WIDTH - 60) continue;
      blocks.push(makeBox(game, bx, y, bw - 2, bh - 2, 'stone'));
    }
  }
  return blocks;
}

export function makeCannon(game, x, y) {
  const base = makeBox(game, x, y, 70, 26, 'steel');
  for (const p of base.particles) p.pinned = true;
  const barrel = addParticle(game.world, x + 34, y - 14, { radius: 6, pinned: true });
  const cannon = { kind: 'cannon', material: 'steel', particles: [...base.particles, barrel], constraints: [...base.constraints], x, y, angle: -0.5 };
  game.parts.push(cannon);
  game.cannon = cannon;
  return cannon;
}

export function fireCannon(game) {
  if (!game.cannon || game.ballsLeft <= 0 || game.state !== 'play') return false;
  game.ballsLeft--;
  const c = game.cannon;
  const mx = c.x + Math.cos(c.angle) * 60;
  const my = c.y - 14 + Math.sin(c.angle) * 60;
  const ball = makeBall(game, mx, my, 13, 'steel');
  const p = ball.particles[0];
  const speed = 780;
  p.px = p.x - Math.cos(c.angle) * speed * FIXED_DT;
  p.py = p.y - Math.sin(c.angle) * speed * FIXED_DT;
  game.score = Math.max(0, game.score - 5);
  return true;
}

export function explodeBomb(game, bomb) {
  const p = bomb.p;
  spawnBurst(game, p.x, p.y);
  const R = 240;
  for (const q of [...game.world.particles]) {
    if (q === p || q.pinned) continue;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > R || d === 0) continue;
    const force = (1 - d / R) * 620 * FIXED_DT;
    const nx = dx / d;
    const ny = dy / d;
    q.px -= nx * force;
    q.py -= ny * force;
  }
  for (const c of [...game.world.constraints]) {
    const mx = (c.a.x + c.b.x) / 2;
    const my = (c.a.y + c.b.y) / 2;
    if (Math.hypot(mx - p.x, my - p.y) < R * 0.75 && c.breakStrain !== Infinity) {
      removeConstraint(game.world, c);
    }
  }
  removePart(game, bomb);
}

export function removePart(game, part) {
  for (const c of [...part.constraints]) removeConstraint(game.world, c);
  for (const p of [...part.particles]) {
    const shared = game.parts.some((other) => other !== part && other.particles.includes(p));
    if (!shared) removeParticle(game.world, p);
  }
  game.parts = game.parts.filter((x) => x !== part);
}

export function nearestParticle(game, x, y, maxDist = 30) {
  let best = null;
  let bestD = maxDist;
  for (const p of game.world.particles) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function addTerrain(game, segments) {
  for (const [x1, y1, x2, y2] of segments) {
    game.terrain.push(addGroundSegment(game.world, x1, y1, x2, y2));
  }
}

function flatGround(game, y = GROUND_Y) {
  addTerrain(game, [[0, y, VIEW_WIDTH, y]]);
}

export function loadMission(game, missionId) {
  game.missionId = missionId;
  game.world.particles.length = 0;
  game.world.constraints.length = 0;
  game.world.ground.length = 0;
  game.parts = [];
  game.fx = [];
  game.terrain = [];
  game.flags = [];
  game.cannon = null;
  game.cart = null;
  game.score = 0;
  game.stars = 0;
  game.ballsLeft = 0;
  game.goPressed = false;
  game.winChecked = false;
  game.elapsed = 0;
  game.builtCount = 0;
  game.brokenCount = 0;
  if (missionId === 'bridge') {
    addTerrain(game, [[0, GROUND_Y, 520, GROUND_Y], [760, GROUND_Y, 1280, GROUND_Y]]);
    makeCart(game, 180, GROUND_Y - 28);
    game.flags.push({ x: 1180, y: GROUND_Y, label: 'FINISH' });
  } else if (missionId === 'tower') {
    flatGround(game);
    addTerrain(game, [[880, 580, 1240, 580]]);
    makeTower(game, 1060, 580, 5, 3);
    makeCannon(game, 130, GROUND_Y - 30);
    game.ballsLeft = 5;
  } else if (missionId === 'ridge') {
    addTerrain(game, [
      [0, GROUND_Y, 260, GROUND_Y],
      [260, GROUND_Y, 440, 580],
      [440, 580, 580, 600],
      [580, 600, 780, 520],
      [780, 520, 920, 580],
      [920, 580, 1080, 580],
      [1080, 580, 1280, 580],
    ]);
    makeCart(game, 140, GROUND_Y - 28);
    game.flags.push({ x: 1200, y: 580, label: 'FLAG' });
  } else {
    flatGround(game);
    makeTower(game, 1020, GROUND_Y, 4, 3);
    makeBall(game, 300, GROUND_Y - 40, 16, 'rubber');
    makeBall(game, 380, GROUND_Y - 30, 12, 'steel');
    makeBox(game, 520, GROUND_Y - 30, 44, 44, 'wood');
  }
}

export function driveCart(game, dir) {
  game.drive = dir;
  if (dir === 0) return;
  // Every motor wheel drives, not just the cart's: a vehicle the player
  // builds from beams and wheels has to move too. The motor pushes the
  // axle, not the rim: a rim torque spins the wheel up faster than the
  // chassis can follow and backflips the cart. Pushing the axle at a
  // capped speed lets the wheels roll on the ground instead.
  for (const part of game.parts) {
    if (part.kind !== 'wheel' || !part.motor) continue;
    const vx = (part.center.x - part.center.px) * 60;
    if (vx * dir >= 260) continue;
    part.center.px -= 0.5 * dir;
  }
}

export function updateWheelAngles(game) {
  for (const part of game.parts) {
    if (part.kind !== 'wheel') continue;
    const vx = part.center.x - part.center.px;
    part.angle += vx / part.r;
  }
  if (game.cart) {
    for (const wheel of game.cart.wheels) {
      const vx = wheel.center.x - wheel.center.px;
      wheel.angle += vx / wheel.r;
    }
  }
}

export function updateGame(game, dt) {
  if (game.state !== 'play') return;
  game.elapsed += dt;
  driveCart(game, game.drive);
  step(game.world, dt);
  updateWheelAngles(game);
  for (const part of [...game.parts]) {
    if (part.kind === 'bomb') {
      part.fuse -= dt;
      if (part.fuse <= 0) explodeBomb(game, part);
    }
  }
  for (const f of game.fx) {
    f.age += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 300 * dt;
  }
  game.fx = game.fx.filter((f) => f.age < f.life);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 22);
  checkWin(game);
}

export function partStrain(part) {
  let worst = 0;
  for (const c of part.constraints) {
    if (c.kind !== 'stick') continue;
    worst = Math.max(worst, constraintStrain(c));
  }
  return worst;
}

function cartCenterX(game) {
  if (!game.cart) return -1;
  let sx = 0;
  for (const p of game.cart.chassis.particles) sx += p.x;
  return sx / game.cart.chassis.particles.length;
}

function towerBlocksDown(game) {
  let down = 0;
  let total = 0;
  for (const part of game.parts) {
    if (part.kind !== 'box' || part.material !== 'stone') continue;
    total++;
    let cy = 0;
    for (const p of part.particles) cy += p.y;
    cy /= part.particles.length;
    let cx = 0;
    for (const p of part.particles) cx += p.x;
    cx /= part.particles.length;
    if (cy > 600 || cx < 880 || cx > 1240) down++;
  }
  return { down, total };
}

function checkWin(game) {
  if (game.winChecked) return;
  if (game.missionId === 'bridge' && game.goPressed) {
    if (cartCenterX(game) > 1000) {
      game.winChecked = true;
      game.state = 'won';
      game.stars = game.elapsed < 45 ? 3 : game.elapsed < 90 ? 2 : 1;
      game.score += 1000 + Math.max(0, Math.round((120 - game.elapsed) * 5)) - game.builtCount * 4;
    }
  } else if (game.missionId === 'tower') {
    const { down, total } = towerBlocksDown(game);
    if (total > 0 && down === total) {
      game.winChecked = true;
      game.state = 'won';
      game.stars = game.ballsLeft >= 2 ? 3 : game.ballsLeft >= 1 ? 2 : 1;
      game.score += 1000 + game.ballsLeft * 120;
    } else if (game.ballsLeft === 0 && game.world.particles.every((p) => Math.abs(p.x - p.px) < 0.6 && Math.abs(p.y - p.py) < 0.6)) {
      game.winChecked = true;
      game.state = 'lost';
    }
  } else if (game.missionId === 'ridge') {
    if (cartCenterX(game) > 1150) {
      game.winChecked = true;
      game.state = 'won';
      game.stars = game.elapsed < 60 ? 3 : game.elapsed < 120 ? 2 : 1;
      game.score += 1000 + Math.max(0, Math.round((150 - game.elapsed) * 5));
    }
  }
}

export function missionObjective(game) {
  if (game.missionId === 'bridge') {
    return game.goPressed ? 'Drive the cart across! (A / D to drive)' : 'Build a bridge over the gap, then press GO';
  }
  if (game.missionId === 'tower') return `Knock every stone block off the platform — ${game.ballsLeft} balls left (SPACE to fire)`;
  if (game.missionId === 'ridge') return 'Build a vehicle and drive it to the flag (A / D to drive)';
  return 'Free play — build anything, then wreck it';
}
