// Wreckwright input: one job — turn mouse and keyboard into game actions
// (pick a tool, drag to build, grab and fling parts, fire, drive, erase).
import { TOOLBAR_HEIGHT, VIEW_WIDTH, VIEW_HEIGHT, TOOLS } from './config.js';
import {
  makeBeam,
  makeBall,
  makeWheel,
  makeBox,
  makeBomb,
  makeRopeBetween,
  makeSpringBetween,
  nearestParticle,
  removePart,
} from './world.js';
import { addParticle, addStick, removeConstraint } from './physics.js';
import { sfx } from './audio.js';

export function createInput(game, canvas, onUiAction) {
  const input = {
    tool: 'wood',
    mouse: { x: 0, y: 0, down: false },
    dragStart: null,
    grabbed: null,
    grabLink: null,
    keys: new Set(),
  };

  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * VIEW_HEIGHT,
    };
  }

  function toolbarHit(p) {
    if (p.y < VIEW_HEIGHT - TOOLBAR_HEIGHT) return null;
    const btnW = 100;
    const x0 = 8;
    const idx = Math.floor((p.x - x0) / btnW);
    if (idx >= 0 && idx < TOOLS.length && p.x - x0 >= 0) return TOOLS[idx].id;
    return 'toolbar';
  }

  function topBarHit(p) {
    if (p.y > 44) return null;
    if (p.x > VIEW_WIDTH - 240) return 'topbar';
    return null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = toGame(e);
    input.mouse = { ...p, down: true };
    if (game.state === 'menu') {
      onUiAction('menu-click', p);
      return;
    }
    if (game.state === 'won' || game.state === 'lost') {
      onUiAction('end-click', p);
      return;
    }
    const toolHit = toolbarHit(p);
    if (toolHit && toolHit !== 'toolbar') {
      input.tool = toolHit;
      sfx.click();
      return;
    }
    if (toolHit === 'toolbar' || topBarHit(p)) return;
    if (game.missionId === 'bridge' && !game.goPressed && game.state === 'play'
      && p.x >= VIEW_WIDTH - 320 && p.x <= VIEW_WIDTH - 200 && p.y >= 56 && p.y <= 92) {
      onUiAction('go');
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    if (input.tool === 'grab') {
      const near = nearestParticle(game, p.x, p.y, 34);
      if (near) {
        const anchor = addParticle(game.world, p.x, p.y, { radius: 4, pinned: true });
        input.grabLink = addStick(game.world, anchor, near, { stiffness: 0.4, breakStrain: Infinity, material: 'rope' });
        input.grabbed = { anchor, target: near };
      }
    } else if (input.tool === 'erase') {
      eraseAt(game, p.x, p.y);
    } else if (['wood', 'steel', 'rope', 'spring'].includes(input.tool)) {
      input.dragStart = { ...p };
    } else {
      placeSingle(game, input.tool, p.x, p.y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toGame(e);
    input.mouse = { ...p, down: input.mouse.down };
    if (input.grabbed) {
      input.grabbed.anchor.x = p.x;
      input.grabbed.anchor.y = p.y;
      input.grabbed.anchor.px = p.x;
      input.grabbed.anchor.py = p.y;
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    const p = toGame(e);
    input.mouse = { ...p, down: false };
    if (input.grabbed) {
      removeConstraint(game.world, input.grabLink);
      removeParticle(game.world, input.grabbed.anchor);
      input.grabbed = null;
      input.grabLink = null;
    }
    if (input.dragStart) {
      const s = input.dragStart;
      const dist = Math.hypot(p.x - s.x, p.y - s.y);
      if (dist > 14) {
        if (input.tool === 'wood' || input.tool === 'steel') {
          if (dist <= 420) {
            makeBeam(game, s.x, s.y, p.x, p.y, input.tool);
            game.builtCount++;
            sfx.place();
          }
        } else if (input.tool === 'rope' || input.tool === 'spring') {
          const a = nearestParticle(game, s.x, s.y, 40) || addParticle(game.world, s.x, s.y, { radius: 5 });
          const b = nearestParticle(game, p.x, p.y, 40) || addParticle(game.world, p.x, p.y, { radius: 5 });
          if (a !== b) {
            if (input.tool === 'rope') makeRopeBetween(game, a, b);
            else makeSpringBetween(game, a, b);
            game.builtCount++;
            sfx.place();
          }
        }
      }
      input.dragStart = null;
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    input.keys.add(e.key.toLowerCase());
    const tool = TOOLS.find((t) => t.key === e.key);
    if (tool) {
      input.tool = tool.id;
      sfx.click();
    }
    if (e.key === ' ') {
      e.preventDefault();
      onUiAction('fire');
    }
    if (e.key.toLowerCase() === 'g') onUiAction('go');
    if (e.key.toLowerCase() === 'r') onUiAction('reset');
    if (e.key.toLowerCase() === 'h') onUiAction('help');
    if (e.key.toLowerCase() === 'm') onUiAction('mute');
    if (e.key === 'Escape') onUiAction('menu');
  });

  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });

  return input;
}

function placeSingle(game, tool, x, y) {
  if (tool === 'ball') {
    makeBall(game, x, y, 14, 'rubber');
  } else if (tool === 'wheel') {
    makeWheel(game, x, y, 22, true);
  } else if (tool === 'crate') {
    makeBox(game, x, y, 46, 46, 'wood');
  } else if (tool === 'bomb') {
    makeBomb(game, x, y);
  } else {
    return;
  }
  game.builtCount++;
  sfx.place();
}

function eraseAt(game, x, y) {
  for (const part of [...game.parts]) {
    if (part.kind === 'cart' || part.kind === 'cannon') continue;
    for (const p of part.particles) {
      if (Math.hypot(p.x - x, p.y - y) < 30) {
        removePart(game, part);
        sfx.click();
        return;
      }
    }
  }
}

export function readDriveKeys(input) {
  const left = input.keys.has('a') || input.keys.has('arrowleft');
  const right = input.keys.has('d') || input.keys.has('arrowright');
  return (right ? 1 : 0) - (left ? 1 : 0);
}
