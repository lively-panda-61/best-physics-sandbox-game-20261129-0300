// Wreckwright entry point: one job — boot the canvas, run the fixed-step
// loop, and wire menu / mission / UI actions together. Shot mode
// (?shot=1..4) renders one deterministic scene and stops, for screenshots.
import { VIEW_WIDTH, VIEW_HEIGHT, FIXED_DT, MISSIONS } from './config.js';
import { createGame, loadMission, fireCannon, updateGame } from './world.js';
import { createInput, readDriveKeys } from './input.js';
import { drawGame } from './render.js';
import { buildShot } from './shots.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotParam = Number(params.get('shot') || 0);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const ui = { help: false, goButton: null, menuButtons: [] };
let game = shotParam >= 1 && shotParam <= 4 ? buildShot(shotParam) : createGame('bridge');
game.state = shotParam ? 'play' : 'menu';

const input = createInput(game, canvas, handleUiAction);

function handleUiAction(action, p) {
  if (action === 'menu-click' && p) {
    for (const b of ui.menuButtons || []) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        loadMission(game, b.mission);
        game.state = 'play';
        sfx.click();
        return;
      }
    }
  }
  if (action === 'end-click') {
    loadMission(game, game.missionId);
    game.state = 'play';
    sfx.click();
  }
  if (action === 'fire') {
    if (game.state === 'play') {
      if (fireCannon(game)) sfx.fire();
    }
  }
  if (action === 'go') {
    if (game.missionId === 'bridge' && game.state === 'play' && !game.goPressed) {
      game.goPressed = true;
      sfx.click();
    }
  }
  if (action === 'reset') {
    loadMission(game, game.missionId);
    game.state = 'play';
    sfx.click();
  }
  if (action === 'help') {
    ui.help = !ui.help;
    sfx.click();
  }
  if (action === 'mute') setMuted(!isMuted());
  if (action === 'menu') {
    loadMission(game, game.missionId);
    game.state = 'menu';
    input.tool = 'wood';
  }
}

let last = performance.now();
let acc = 0;
let prevState = game.state;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  game.drive = readDriveKeys(input);
  if (game.state === 'play') {
    acc += dt;
    let steps = 0;
    while (acc >= FIXED_DT && steps < 4) {
      updateGame(game, FIXED_DT);
      acc -= FIXED_DT;
      steps++;
    }
    if (steps === 4) acc = 0;
  }
  if (game.cannon && game.state === 'play') {
    const dx = input.mouse.x - game.cannon.x;
    const dy = input.mouse.y - (game.cannon.y - 14);
    game.cannon.angle = Math.max(-1.35, Math.min(-0.08, Math.atan2(dy, dx)));
  }
  drawGame(ctx, game, input, ui);
  if (game.state === 'won' && prevState !== 'won') sfx.win();
  prevState = game.state;
  requestAnimationFrame(frame);
}

if (shotParam >= 1 && shotParam <= 4) {
  // Deterministic screenshot: the scene is already stepped, draw once and stop.
  drawGame(ctx, game, input, ui);
  document.title = 'shot-ready';
} else if (params.get('menu-shot')) {
  // One menu frame for a screenshot, then stop.
  requestAnimationFrame(() => {
    drawGame(ctx, game, input, ui);
    document.title = 'shot-ready';
  });
} else {
  requestAnimationFrame(frame);
}
