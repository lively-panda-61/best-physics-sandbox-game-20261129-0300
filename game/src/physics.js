// Wreckwright physics: a small 2D verlet engine.
// One job: particles, distance constraints and collisions. No DOM, no rendering,
// so the same module runs in the browser and under node --test.
export const DEFAULT_GRAVITY = 900;
export const SOLVER_ITERATIONS = 10;

export function createWorld({ width = 1280, height = 800, gravity = DEFAULT_GRAVITY } = {}) {
  return {
    width,
    height,
    gravity,
    time: 0,
    particles: [],
    constraints: [],
    ground: [],
    onBreak: null,
  };
}

export function addParticle(world, x, y, { radius = 6, mass = 1, pinned = false, label = '' } = {}) {
  const p = { x, y, px: x, py: y, radius, mass, invMass: pinned ? 0 : 1 / mass, pinned, label, id: world.particles.length };
  world.particles.push(p);
  return p;
}

export function addGroundSegment(world, x1, y1, x2, y2) {
  const seg = { x1, y1, x2, y2 };
  world.ground.push(seg);
  return seg;
}

export function addStick(world, a, b, { stiffness = 1, breakStrain = Infinity, material = 'wood' } = {}) {
  const restLength = Math.hypot(b.x - a.x, b.y - a.y);
  const c = { kind: 'stick', a, b, restLength, stiffness, breakStrain, material };
  world.constraints.push(c);
  return c;
}

export function addSpring(world, a, b, { restLength = null, stiffness = 0.15, material = 'spring' } = {}) {
  const c = {
    kind: 'spring',
    a,
    b,
    restLength: restLength ?? Math.hypot(b.x - a.x, b.y - a.y),
    stiffness,
    breakStrain: Infinity,
    material,
  };
  world.constraints.push(c);
  return c;
}

export function addRope(world, a, b, { maxLength = null, material = 'rope' } = {}) {
  const c = {
    kind: 'rope',
    a,
    b,
    restLength: maxLength ?? Math.hypot(b.x - a.x, b.y - a.y),
    stiffness: 1,
    breakStrain: Infinity,
    material,
  };
  world.constraints.push(c);
  return c;
}

export function constraintStrain(c) {
  const len = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
  return Math.abs(len - c.restLength) / c.restLength;
}

export function particleSpeed(p) {
  return Math.hypot(p.x - p.px, p.y - p.py) * 60;
}

export function removeConstraint(world, c) {
  const i = world.constraints.indexOf(c);
  if (i !== -1) world.constraints.splice(i, 1);
}

export function removeParticle(world, p) {
  world.constraints = world.constraints.filter((c) => c.a !== p && c.b !== p);
  const i = world.particles.indexOf(p);
  if (i !== -1) world.particles.splice(i, 1);
}

function integrate(world, dt) {
  const dt2 = dt * dt;
  for (const p of world.particles) {
    if (p.pinned) continue;
    const vx = (p.x - p.px) * 0.995;
    const vy = (p.y - p.py) * 0.995;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + world.gravity * dt2;
  }
}

function solveConstraints(world) {
  for (let iter = 0; iter < SOLVER_ITERATIONS; iter++) {
    for (const c of [...world.constraints]) {
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const len = Math.hypot(dx, dy);
      if (len === 0) continue;
      if (c.kind === 'rope') {
        if (len <= c.restLength) continue;
      }
      const diff = (len - c.restLength) / len;
      const totalInv = c.a.invMass + c.b.invMass;
      if (totalInv === 0) continue;
      const k = c.kind === 'spring' ? c.stiffness : c.stiffness;
      const corr = diff * k;
      const ax = (dx * corr * c.a.invMass) / totalInv;
      const ay = (dy * corr * c.a.invMass) / totalInv;
      const bx = (dx * corr * c.b.invMass) / totalInv;
      const by = (dy * corr * c.b.invMass) / totalInv;
      c.a.x += ax;
      c.a.y += ay;
      c.b.x -= bx;
      c.b.y -= by;
    }
  }
}

function collideParticles(world) {
  const ps = world.particles;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const dist = Math.sqrt(d2);
      const overlap = min - dist;
      const totalInv = a.invMass + b.invMass;
      if (totalInv === 0) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const aShare = (a.invMass / totalInv) * overlap;
      const bShare = (b.invMass / totalInv) * overlap;
      // Move each particle's previous position by the same push, so the
      // separation itself adds no velocity (verlet reads x - px as speed).
      a.x -= nx * aShare;
      a.y -= ny * aShare;
      a.px -= nx * aShare;
      a.py -= ny * aShare;
      b.x += nx * bShare;
      b.y += ny * bShare;
      b.px += nx * bShare;
      b.py += ny * bShare;
    }
  }
}

function collideSticks(world) {
  // A stick is a solid edge: any particle that is not one of its endpoints
  // collides with the segment as a capsule. Without this, wheels and boxes
  // fall straight through player-built beams. A particle directly joined to
  // either endpoint is skipped: joints sit on neighbouring sticks by design,
  // and pushing them would blow the structure apart.
  const R = 5;
  const neighbours = new Map();
  for (const c of world.constraints) {
    if (!neighbours.has(c.a)) neighbours.set(c.a, new Set());
    if (!neighbours.has(c.b)) neighbours.set(c.b, new Set());
    neighbours.get(c.a).add(c.b);
    neighbours.get(c.b).add(c.a);
  }
  for (const c of world.constraints) {
    if (c.kind !== 'stick') continue;
    const ax = c.a.x;
    const ay = c.a.y;
    const bx = c.b.x;
    const by = c.b.y;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    for (const p of world.particles) {
      if (p === c.a || p === c.b || p.pinned) continue;
      const nb = neighbours.get(p);
      if (nb && (nb.has(c.a) || nb.has(c.b))) continue;
      let t = len2 === 0 ? 0 : ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + dx * t;
      const cy = ay + dy * t;
      const ox = p.x - cx;
      const oy = p.y - cy;
      const min = p.radius + R;
      const dist = Math.hypot(ox, oy);
      if (dist >= min || dist === 0) continue;
      const nx = ox / dist;
      const ny = oy / dist;
      // Velocity from before the push: the push itself must not become speed.
      const vx0 = p.x - p.px;
      const vy0 = p.y - p.py;
      const vn0 = vx0 * nx + vy0 * ny;
      const oldX = p.x;
      const oldY = p.y;
      p.x = cx + nx * min;
      p.y = cy + ny * min;
      if (vn0 < 0) {
        // Moving into the stick: drop the inward speed. Friction scales with
        // the impact: a gentle rest barely slows a roll, a hard hit grips.
        const grip = 1 - Math.min(0.6, Math.abs(vn0) / 1500);
        p.px = p.x - (vx0 - vn0 * nx) * grip;
        p.py = p.y - (vy0 - vn0 * ny) * grip;
      } else {
        p.px += p.x - oldX;
        p.py += p.y - oldY;
      }
    }
  }
}

function collideGround(world) {
  for (const p of world.particles) {
    if (p.pinned) continue;
    for (const seg of world.ground) {
      const dx = seg.x2 - seg.x1;
      const dy = seg.y2 - seg.y1;
      const len2 = dx * dx + dy * dy;
      let t = len2 === 0 ? 0 : ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = seg.x1 + dx * t;
      const cy = seg.y1 + dy * t;
      const ox = p.x - cx;
      const oy = p.y - cy;
      const dist = Math.hypot(ox, oy);
      if (dist >= p.radius || dist === 0) continue;
      const nx = ox / dist;
      const ny = oy / dist;
      const vx0 = p.x - p.px;
      const vy0 = p.y - p.py;
      const vn0 = vx0 * nx + vy0 * ny;
      const oldX = p.x;
      const oldY = p.y;
      p.x = cx + nx * p.radius;
      p.y = cy + ny * p.radius;
      if (vn0 < 0) {
        // Ground friction scales with the impact: a gentle rest barely slows
        // a roll, a hard landing grips.
        const grip = 1 - Math.min(0.6, Math.abs(vn0) / 1500);
        p.px = p.x - (vx0 - vn0 * nx) * grip;
        p.py = p.y - (vy0 - vn0 * ny) * grip;
      } else {
        p.px += p.x - oldX;
        p.py += p.y - oldY;
      }
    }
    if (p.x < p.radius) p.x = p.radius;
    if (p.x > world.width - p.radius) p.x = world.width - p.radius;
    if (p.y > world.height - p.radius) {
      p.y = world.height - p.radius;
      p.py = p.y;
    }
  }
}

function breakOverstrained(world) {
  const broken = [];
  for (const c of [...world.constraints]) {
    if (c.breakStrain !== Infinity && constraintStrain(c) > c.breakStrain) {
      removeConstraint(world, c);
      broken.push(c);
    }
  }
  if (broken.length > 0 && typeof world.onBreak === 'function') {
    for (const c of broken) world.onBreak(c);
  }
  return broken;
}

function substep(world, dt) {
  integrate(world, dt);
  // Snap first: a stick stretched past its limit breaks instead of yanking
  // its particles back into place.
  breakOverstrained(world);
  solveConstraints(world);
  collideParticles(world);
  collideSticks(world);
  collideGround(world);
  solveConstraints(world);
  // Collisions run last on purpose: a final constraint pass would push a
  // wheel's rim particle back through the floor it just rested on, and the
  // ground would never win. The last pass leaves every part out of the
  // surfaces it touches.
  collideParticles(world);
  collideSticks(world);
  collideGround(world);
}

export function step(world, dt) {
  world.time += dt;
  substep(world, dt);
}
