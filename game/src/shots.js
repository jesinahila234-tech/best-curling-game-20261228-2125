// Deterministic screenshot scenes (?shot=cover|aim|sweep|end). Each one
// sets up a real mid-match sheet — house, both rinks' stones, brush
// trail, end, hammer and score — and freezes it, so the pictures are
// honest renders of the game itself, identical on every load.

import { SHEET } from './config.js';
import { makeStone } from './physics.js';
import { scoringStoneIds } from './rules.js';

function placedStone(team, x, y, angle) {
  const stone = makeStone(team, x, y);
  stone.delivered = true;
  stone.angle = angle;
  return stone;
}

function brushArc(state, fromX, fromY, toX, bend, team) {
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const x = fromX + (toX - fromX) * t;
    const y = fromY + bend * Math.sin(t * Math.PI * 0.62) + (SHEET.centerY - fromY) * t * t * 0.35;
    state.brushTrail.push({
      x,
      y,
      angle: Math.atan2(bend * 0.004, 1),
      life: 0.25 + t * 0.75,
      team,
    });
  }
}

function baseScene(state, end, scores, totals, hammerTeam, delivered) {
  state.end = end;
  state.scores = scores;
  state.totals = totals;
  state.hammerTeam = hammerTeam;
  state.delivered = delivered;
  state.brushTrail = [];
  state.particles = [];
  state.scoringIds = null;
  state.help = false;
  state.paused = false;
  state.time = 4.2;
}

// Cover: End 3, Ember sweeping the draw that decides it, house full.
function coverScene(state) {
  baseScene(state, 3, [[2, 0, null, null], [0, 3, null, null]], [2, 3], 0, [7, 8]);
  const cy = SHEET.centerY;
  state.stones = [
    placedStone(1, SHEET.teeX - 14, cy - 46, 0.7),
    placedStone(0, SHEET.teeX + 52, cy + 30, 2.1),
    placedStone(1, SHEET.teeX + 96, cy - 58, 1.2),
    placedStone(0, SHEET.teeX - 88, cy + 74, -0.4),
    placedStone(1, SHEET.teeX - 118, cy - 96, 2.8),
    placedStone(0, 884, cy - 64, 0.2),
    placedStone(1, 858, cy + 92, 1.9),
    placedStone(0, SHEET.teeX + 128, cy + 84, -1.1),
  ];
  const sliding = placedStone(0, 792, cy + 54, 0.9);
  sliding.vx = 128;
  sliding.vy = -26;
  sliding.turn = -1;
  state.stones.push(sliding);
  state.activeStoneId = sliding.id;
  state.activeTeam = 0;
  state.phase = 'sliding';
  state.turnTeam = 0;
  state.sweepPower = 0.86;
  state.sweepersVisible = true;
  brushArc(state, 452, cy + 118, 792, -58, 0);
  state.message = 'Last stone of End 3 — sweeping the draw home!';
  state.subMessage = 'Ember holds the hammer and needs two. The brush trail tells the story.';
}

// Aim: End 2, broom set, curling preview bending around the guard.
function aimScene(state) {
  baseScene(state, 2, [[2, null, null, null], [0, null, null, null]], [2, 0], 1, [3, 3]);
  const cy = SHEET.centerY;
  state.stones = [
    placedStone(1, SHEET.teeX - 8, cy + 18, 1.4),
    placedStone(0, SHEET.teeX + 74, cy - 52, -0.8),
    placedStone(1, 876, cy - 30, 0.5),
    placedStone(0, 902, cy + 104, 2.4),
    placedStone(1, SHEET.teeX - 104, cy - 88, -2.0),
    placedStone(0, SHEET.teeX + 122, cy + 66, 0.9),
  ];
  state.phase = 'aim';
  state.turnTeam = 0;
  state.activeStoneId = -1;
  state.sweepersVisible = false;
  state.turnChoice = -1;
  state.aimX = SHEET.teeX - 30;
  state.aimY = cy + 96;
  state.aimSpeed = 306;
  state.charging = true;
  brushArc(state, 520, cy - 96, 856, 30, 1);
  state.message = 'Your stone: draw around the guard.';
  state.subMessage = 'Frost counts one and holds the hammer. Out-turn bends it back to the button.';
}

// Sweep: End 4, a Frost draw curling in with both sweepers working.
function sweepScene(state) {
  baseScene(state, 4, [[2, 0, 2, null], [0, 3, 0, null]], [4, 3], 1, [8, 7]);
  const cy = SHEET.centerY;
  state.stones = [
    placedStone(0, SHEET.teeX - 26, cy - 30, 0.4),
    placedStone(0, SHEET.teeX + 58, cy + 44, 2.6),
    placedStone(1, SHEET.teeX + 104, cy - 70, -1.3),
    placedStone(1, 888, cy + 58, 1.1),
    placedStone(0, 868, cy - 152, -0.6),
    placedStone(1, SHEET.teeX - 122, cy + 88, 2.2),
  ];
  const sliding = placedStone(1, 796, cy - 88, -0.7);
  sliding.vx = 142;
  sliding.vy = 30;
  sliding.turn = 1;
  state.stones.push(sliding);
  state.activeStoneId = sliding.id;
  state.activeTeam = 1;
  state.phase = 'sliding';
  state.turnTeam = 1;
  state.sweepPower = 0.78;
  state.sweepersVisible = true;
  brushArc(state, 470, cy - 132, 796, 44, 1);
  state.message = 'Frost sweeps the last stone of the match…';
  state.subMessage = 'Ember counts two. Sweeping holds the line and stretches the draw.';
}

// End: the summary after End 3, scoring stones ringed in gold.
function endScene(state) {
  baseScene(state, 3, [[2, 0, 2, null], [0, 3, 0, null]], [4, 3], 0, [8, 8]);
  const cy = SHEET.centerY;
  state.stones = [
    placedStone(0, SHEET.teeX - 18, cy + 12, 0.9),
    placedStone(0, SHEET.teeX + 56, cy - 40, 2.3),
    placedStone(1, SHEET.teeX + 96, cy + 58, -0.5),
    placedStone(1, SHEET.teeX - 96, cy - 78, 1.7),
    placedStone(0, 890, cy + 84, 0.1),
    placedStone(1, 864, cy - 58, -2.4),
    placedStone(0, SHEET.teeX + 130, cy - 96, 1.0),
    placedStone(1, SHEET.teeX - 132, cy + 102, 2.9),
  ];
  state.phase = 'endSummary';
  state.turnTeam = 1;
  state.activeStoneId = -1;
  state.sweepersVisible = false;
  state.scoringIds = scoringStoneIds(state.stones);
  state.endHeadline = 'EMBER SCORES 2';
  state.endDetail = 'The draw around the guard held. Frost takes the hammer.';
  state.nextHammerTeam = 1;
  brushArc(state, 500, cy + 96, 900, -40, 0);
  state.message = 'End 3 to Ember — 4–3 with one end to play.';
  state.subMessage = 'Frost will hold the hammer in End 4. Every stone matters now.';
}

export function applyShotScene(state, shotName) {
  const scenes = {
    cover: coverScene,
    aim: aimScene,
    sweep: sweepScene,
    end: endScene,
  };
  const scene = scenes[shotName];
  if (!scene) return false;
  scene(state);
  state.shotMode = true;
  return true;
}
