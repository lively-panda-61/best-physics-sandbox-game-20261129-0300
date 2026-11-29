// Tests for the Wreckwright verlet physics engine (game/src/physics.js).
// Run with: node --test tests/test_physics.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorld,
  addParticle,
  addStick,
  addSpring,
  addRope,
  addGroundSegment,
  step,
  particleSpeed,
  constraintStrain,
} from '../game/src/physics.js';

const DT = 1 / 60;

function fallSteps(world, n) {
  for (let i = 0; i < n; i++) step(world, DT);
}

test('a free particle falls under gravity', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 900 });
  const p = addParticle(world, 100, 100, { radius: 6 });
  fallSteps(world, 30);
  assert.ok(p.y > 100, `expected fall, y=${p.y}`);
  assert.ok(particleSpeed(p) > 100, `expected speed, got ${particleSpeed(p)}`);
});

test('a pinned particle never moves', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 900 });
  const p = addParticle(world, 200, 200, { radius: 6, pinned: true });
  fallSteps(world, 60);
  assert.equal(p.x, 200);
  assert.equal(p.y, 200);
});

test('a stick holds two particles near its rest length', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 900 });
  const a = addParticle(world, 100, 100, { radius: 5 });
  const b = addParticle(world, 200, 100, { radius: 5 });
  const stick = addStick(world, a, b, { stiffness: 1 });
  fallSteps(world, 60);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  assert.ok(Math.abs(len - stick.restLength) < 1.5, `length drifted to ${len}`);
});

test('a spring pulls stretched particles back toward rest length', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 0 });
  const a = addParticle(world, 100, 100, { radius: 5, pinned: true });
  const b = addParticle(world, 300, 100, { radius: 5 });
  addSpring(world, a, b, { restLength: 100, stiffness: 0.2 });
  fallSteps(world, 120);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  assert.ok(Math.abs(len - 100) < 25, `spring did not settle, length=${len}`);
});

test('a rope never pushes slack particles apart', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 0 });
  const a = addParticle(world, 100, 100, { radius: 5, pinned: true });
  const b = addParticle(world, 130, 100, { radius: 5 });
  addRope(world, a, b, { maxLength: 200 });
  fallSteps(world, 30);
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) < 140, 'rope pushed a slack particle');
});

test('a rope stops a falling particle at its max length', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 900 });
  const a = addParticle(world, 640, 100, { radius: 5, pinned: true });
  const b = addParticle(world, 640, 150, { radius: 5 });
  addRope(world, a, b, { maxLength: 120 });
  fallSteps(world, 120);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  assert.ok(len <= 122, `rope stretched to ${len}`);
  assert.ok(b.y > 150, 'particle did not fall at all');
});

test('a particle resting on flat ground does not sink', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 900 });
  addGroundSegment(world, 0, 700, 1280, 700);
  const p = addParticle(world, 400, 680, { radius: 10 });
  fallSteps(world, 180);
  assert.ok(p.y <= 691, `particle sank to y=${p.y}`);
  assert.ok(p.y > 650, `particle never reached the ground, y=${p.y}`);
});

test('two overlapping particles push apart', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 0 });
  const a = addParticle(world, 100, 100, { radius: 20 });
  const b = addParticle(world, 115, 100, { radius: 20 });
  fallSteps(world, 30);
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  assert.ok(dist >= 39, `particles still overlap, dist=${dist}`);
});

test('a stick breaks past its break strain', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 0 });
  const a = addParticle(world, 100, 100, { radius: 5, pinned: true });
  const b = addParticle(world, 200, 100, { radius: 5 });
  const stick = addStick(world, a, b, { stiffness: 1, breakStrain: 0.05 });
  b.x = 400;
  b.y = 100;
  b.px = 400;
  b.py = 100;
  assert.ok(constraintStrain(stick) > 0.05, 'setup strain too small');
  step(world, DT);
  assert.ok(!world.constraints.includes(stick), 'overstrained stick survived');
});

test('a chain of sticks hangs and swings without exploding', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 900 });
  let prev = addParticle(world, 640, 80, { radius: 5, pinned: true });
  const links = [];
  for (let i = 1; i <= 8; i++) {
    const p = addParticle(world, 640, 80 + i * 20, { radius: 5 });
    links.push(addStick(world, prev, p, { stiffness: 1 }));
    prev = p;
  }
  fallSteps(world, 180);
  for (const stick of links) {
    const len = Math.hypot(stick.b.x - stick.a.x, stick.b.y - stick.a.y);
    assert.ok(Math.abs(len - stick.restLength) < 3, `chain link stretched to ${len}`);
    assert.ok(Number.isFinite(stick.b.x) && Number.isFinite(stick.b.y), 'particle went NaN');
  }
});

test('a ball dropped on a beam rests on it instead of falling through', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 900 });
  const a = addParticle(world, 300, 400, { radius: 5, pinned: true });
  const b = addParticle(world, 500, 400, { radius: 5, pinned: true });
  addStick(world, a, b, { stiffness: 1 });
  const ball = addParticle(world, 400, 360, { radius: 12 });
  fallSteps(world, 120);
  assert.ok(ball.y < 420, `ball fell through the beam to y=${ball.y}`);
  assert.ok(ball.y > 370, `ball never reached the beam, y=${ball.y}`);
});

test('a wheel rolls along a beam without sinking through it', () => {
  const world = createWorld({ width: 1280, height: 800, gravity: 900 });
  const a = addParticle(world, 200, 400, { radius: 5, pinned: true });
  const b = addParticle(world, 900, 400, { radius: 5, pinned: true });
  addStick(world, a, b, { stiffness: 1 });
  const wheel = addParticle(world, 300, 360, { radius: 20 });
  wheel.px = wheel.x - 3;
  fallSteps(world, 120);
  assert.ok(wheel.y < 420, `wheel sank through the beam to y=${wheel.y}`);
  assert.ok(wheel.x > 400, `wheel did not roll, x=${wheel.x}`);
});
