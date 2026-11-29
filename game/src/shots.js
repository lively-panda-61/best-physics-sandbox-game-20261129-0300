// Wreckwright shots: one job — build the exact deterministic scene each
// screenshot shows, using only the game's own builders and physics.
// Shot 1: bridge mission, cart mid-crossing on a sagging wooden truss bridge.
// Shot 2: tower mission, tower mid-topple, cannonball in flight.
// Shot 3: ridge mission, cart flying off a crest.
// Shot 4: free play, a tall crane leaning over the tower as a bomb goes off.
import { createGame, makeBeam, makeBeamChain, makeBall, makeBomb, makeTower, fireCannon, explodeBomb, spawnDust, driveCart, updateWheelAngles } from './world.js';
import { step, addStick } from './physics.js';
import { FIXED_DT, GROUND_Y } from './config.js';

function settle(game, steps) {
  for (let i = 0; i < steps; i++) {
    if (game.drive) driveCart(game, game.drive);
    step(game.world, FIXED_DT);
    updateWheelAngles(game);
  }
}

export function buildShot(n) {
  if (n === 1) {
    const game = createGame('bridge', 11);
    game.state = 'play';
    const deckY = GROUND_Y - 8;
    // A stiff truss: top deck chain plus a deep lower chord, braced together,
    // ends pinned to the gap's edges, so the cart can roll across it. The
    // depth is what holds it: a shallow truss sags into a V under the cart.
    // Steel deck: the cart is heavy, and a wooden deck snaps under it.
    const deckPts = [];
    for (let x = 520; x <= 760; x += 40) deckPts.push([x, deckY]);
    const deck = makeBeamChain(game, deckPts, 'steel');
    deck.particles[0].pinned = true;
    deck.particles[deck.particles.length - 1].pinned = true;
    const lowPts = [];
    for (let x = 520; x <= 760; x += 40) lowPts.push([x, deckY + 64]);
    const low = makeBeamChain(game, lowPts, 'steel');
    low.particles[0].pinned = true;
    low.particles[low.particles.length - 1].pinned = true;
    for (let i = 0; i < deckPts.length; i++) {
      addStick(game.world, deck.particles[i], low.particles[i], { stiffness: 1, breakStrain: 0.35, material: 'steel' });
      if (i > 0) addStick(game.world, deck.particles[i - 1], low.particles[i], { stiffness: 1, breakStrain: 0.35, material: 'steel' });
    }
    // Cart already rolling across the deck, mid-gap. A solid wheel rests
    // with its centre a tyre-radius plus a stick-radius above the deck.
    const cart = game.cart;
    for (const p of cart.particles) {
      p.x += 340;
      p.px = p.x - 1.8;
      p.y -= 15;
      p.py = p.y;
    }
    game.goPressed = true;
    game.drive = 1;
    settle(game, 40);
    spawnDust(game, 640, deckY, 10, '#b07a3e');
    settle(game, 6);
    return game;
  }
  if (n === 2) {
    const game = createGame('tower', 22);
    game.state = 'play';
    game.cannon.angle = -0.42;
    fireCannon(game);
    settle(game, 52);
    // Tip the top rows over by hand so the tower is visibly falling.
    const top = game.parts.filter((pt) => pt.kind === 'box' && pt.material === 'stone');
    top.slice(0, 4).forEach((block, i) => {
      for (const p of block.particles) {
        p.px -= 3.2 + i * 0.4;
        p.x += 2;
      }
    });
    settle(game, 12);
    return game;
  }
  if (n === 3) {
    const game = createGame('ridge', 33);
    game.state = 'play';
    // The rover drives itself up the slope and launches off the crest.
    game.drive = 1;
    // A wooden kicker ramp lying on the slope ahead.
    makeBeamChain(game, [[580, 566], [640, 536], [700, 506]], 'wood');
    game.goPressed = true;
    settle(game, 118);
    spawnDust(game, 470, 560, 12, '#79a85b');
    settle(game, 4);
    return game;
  }
  const game = createGame('free', 44);
  game.state = 'play';
  // A tall wooden crane, two braced legs and a jib, leaning over the tower.
  const left = makeBeamChain(game, [[620, GROUND_Y], [620, 540], [620, 440], [620, 340]], 'wood');
  const right = makeBeamChain(game, [[680, GROUND_Y], [680, 540], [680, 440], [680, 340]], 'wood');
  left.particles[0].pinned = true;
  right.particles[0].pinned = true;
  for (let i = 0; i < 4; i++) {
    addStick(game.world, left.particles[i], right.particles[i], { stiffness: 1, breakStrain: 0.12, material: 'wood' });
    if (i < 3) addStick(game.world, left.particles[i], right.particles[i + 1], { stiffness: 1, breakStrain: 0.12, material: 'wood' });
  }
  const jib = makeBeamChain(game, [[620, 340], [720, 360], [820, 385]], 'wood');
  addStick(game.world, left.particles[3], jib.particles[0], { stiffness: 1, breakStrain: 0.12, material: 'wood' });
  addStick(game.world, right.particles[3], jib.particles[1], { stiffness: 1, breakStrain: 0.12, material: 'wood' });
  makeBall(game, 820, 410, 12, 'steel');
  const bomb = makeBomb(game, 700, GROUND_Y - 30);
  bomb.fuse = 0.05;
  settle(game, 60);
  // Lean the crane over the tower.
  for (const part of [left, right, jib]) {
    for (const p of part.particles) {
      if (p.y < 560) p.px -= 1.6;
    }
  }
  settle(game, 16);
  explodeBomb(game, bomb);
  settle(game, 3);
  return game;
}
