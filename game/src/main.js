// Lantern Ice match flow: title, aiming, charging the weight, sliding
// and sweeping, the Frost skip's turn, end summaries and the final
// score. Physics, rules, AI and drawing live in their own files; this
// one conducts them.

import { DIFFICULTIES, ICE, MATCH, SHEET, TEAMS, weightBandName } from './config.js';
import { RinkAudio } from './audio.js';
import { aiSweepPlan, planAiShot } from './ai.js';
import { bindInput, buttonAt } from './input.js';
import {
  anyStoneMoving,
  cloneStones,
  makeStone,
  releaseStone,
  simulateShot,
  stepStones,
  stoneSpeed,
} from './physics.js';
import { createRinkAssets, drawScene } from './render.js';
import {
  countingStones,
  describeEndResult,
  firstThrower,
  hogLineViolation,
  illegallyRemovedGuard,
  nextHammer,
  scoreEnd,
  scoringStoneIds,
} from './rules.js';
import { makeRng, seedFromQuery } from './rng.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const assets = createRinkAssets();
const audio = new RinkAudio();
const query = new URLSearchParams(window.location.search);
const rng = makeRng(seedFromQuery(window.location.search));

const state = {
  phase: 'title',
  stones: [],
  end: 1,
  hammerTeam: 1,
  nextHammerTeam: 1,
  scores: [Array(MATCH.ends).fill(null), Array(MATCH.ends).fill(null)],
  totals: [0, 0],
  delivered: [0, 0],
  turnTeam: 0,
  activeTeam: 0,
  activeStoneId: -1,
  aimX: SHEET.teeX,
  aimY: SHEET.centerY - 72,
  aimSpeed: 302,
  aimPath: [],
  turnChoice: 1,
  charging: false,
  chargeTime: 0,
  lastWeight: 302,
  sweepPower: 0,
  sweepersVisible: false,
  brushTrail: [],
  particles: [],
  message: 'Welcome to the Aurora Rink.',
  subMessage: 'Pick the Frost skip\'s strength, then start the match.',
  aiCall: '',
  endHeadline: '',
  endDetail: '',
  scoringIds: null,
  winner: 0,
  difficulty: 1,
  help: false,
  paused: false,
  muted: false,
  time: 0,
  buttons: [],
  shotMode: false,
};

let snapshotBeforeShot = [];
let deliveriesBeforeShot = 0;
let slideTime = 0;
let aiTimer = 0;
let plannedAiShot = null;
let brushTimer = 0;
let sweepHeld = false;
let input = null;

function setMessage(message, subMessage) {
  state.message = message;
  if (subMessage !== undefined) state.subMessage = subMessage;
}

function countingText() {
  const counts = countingStones(state.stones);
  if (counts[0] > 0) return `Ember counting ${counts[0]}.`;
  if (counts[1] > 0) return `Frost counting ${counts[1]}.`;
  return 'House is empty.';
}

function setupTitleSheet() {
  const cy = SHEET.centerY;
  const demo = [
    [1, SHEET.teeX - 16, cy - 44, 0.7],
    [0, SHEET.teeX + 54, cy + 34, 2.1],
    [1, SHEET.teeX + 98, cy - 56, 1.2],
    [0, SHEET.teeX - 90, cy + 72, -0.4],
    [0, 884, cy - 62, 0.2],
    [1, 858, cy + 94, 1.9],
  ];
  state.stones = demo.map(([team, x, y, angle]) => {
    const stone = makeStone(team, x, y);
    stone.delivered = true;
    stone.angle = angle;
    return stone;
  });
  state.brushTrail = [];
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    state.brushTrail.push({
      x: 470 + t * 330,
      y: cy + 112 - Math.sin(t * 1.9) * 62,
      angle: -0.12,
      life: 0.25 + t * 0.7,
      team: 0,
    });
  }
  state.delivered = [5, 5];
  state.end = 3;
  state.hammerTeam = 0;
  state.scores = [[2, 0, null, null], [0, 3, null, null]];
  state.totals = [2, 3];
}

function startMatch() {
  state.scores = [Array(MATCH.ends).fill(null), Array(MATCH.ends).fill(null)];
  state.totals = [0, 0];
  state.scoringIds = null;
  // Frost holds the hammer first, so you throw the opening stone.
  startEnd(1, 1);
  setMessage(
    `End 1 — you throw first, Frost holds the hammer.`,
    'Aim the broom, choose a turn, hold to charge the weight.',
  );
}

function startEnd(end, hammerTeam) {
  state.end = end;
  state.hammerTeam = hammerTeam;
  state.stones = [];
  state.delivered = [0, 0];
  state.brushTrail = [];
  state.particles = [];
  state.scoringIds = null;
  state.activeStoneId = -1;
  state.sweepPower = 0;
  state.sweepersVisible = false;
  beginTurn(firstThrower(hammerTeam));
}

function beginTurn(team) {
  state.turnTeam = team;
  state.charging = false;
  state.sweepPower = 0;
  state.sweepersVisible = false;
  if (team === 0) {
    state.phase = 'aim';
    state.aimX = SHEET.teeX;
    state.aimY = SHEET.centerY - state.turnChoice * 72;
    state.aimSpeed = state.lastWeight;
    const stonesLeft = MATCH.stonesPerEnd - state.delivered[0];
    setMessage(
      stonesLeft === 1 && state.hammerTeam === 0
        ? 'Last stone — the hammer is yours. Make it count.'
        : `Your stone (${stonesLeft} left this end). ${countingText()}`,
      'Mouse aims the broom · Q/E turn · hold and release for weight.',
    );
    refreshAimPath();
  } else {
    state.phase = 'aiThink';
    aiTimer = 1.15;
    plannedAiShot = planAiShot(state.stones, 1, {
      deliveries: state.delivered[0] + state.delivered[1],
      hammerTeam: state.hammerTeam,
      stonesLeftMine: MATCH.stonesPerEnd - state.delivered[1],
      stonesLeftFoe: MATCH.stonesPerEnd - state.delivered[0],
    }, rng, DIFFICULTIES[state.difficulty]);
    state.aiCall = plannedAiShot.call;
    setMessage('Frost to throw.', `${countingText()} Watch the call, then the curl.`);
  }
}

function aimAngle() {
  return Math.atan2(state.aimY - SHEET.centerY, state.aimX - SHEET.hackX);
}

function refreshAimPath() {
  const sim = simulateShot(state.stones, {
    team: 0,
    angle: aimAngle(),
    speed: state.aimSpeed,
    turn: state.turnChoice,
    sweepPlan: null,
  }, { dt: 1 / 90 });
  state.aimPath = sim.path;
}

function deliver(team, angle, speed, turn) {
  snapshotBeforeShot = cloneStones(state.stones);
  deliveriesBeforeShot = state.delivered[0] + state.delivered[1];
  const stone = releaseStone(team, angle, speed, turn);
  state.stones.push(stone);
  state.delivered[team] += 1;
  state.activeStoneId = stone.id;
  state.activeTeam = team;
  state.phase = 'sliding';
  state.charging = false;
  state.sweepPower = 0;
  slideTime = 0;
  brushTimer = 0;
  audio.ensureStarted();
  audio.releaseWhoosh();
  if (team === 0) {
    state.lastWeight = speed;
    setMessage(
      `${weightBandName(speed)} weight away — now sweep!`,
      'Hold or mash Space / mouse: farther, straighter, yours to steer.',
    );
  } else {
    setMessage(plannedAiShot ? plannedAiShot.call : 'Frost delivers.',
      'Their sweepers will work it home if it dies early.');
  }
}

function settleShot() {
  const thrown = state.stones.find((s) => s.id === state.activeStoneId);
  state.sweepersVisible = false;
  state.sweepPower = 0;
  audio.setSweepLevel(0, false);
  audio.setSlideLevel(0);

  const illegal = illegallyRemovedGuard(
    snapshotBeforeShot, state.stones, state.activeTeam, deliveriesBeforeShot,
  );
  if (illegal) {
    // Free-guard rule: everything goes back, the thrown stone is pulled.
    state.stones = snapshotBeforeShot;
    setMessage(
      'Free-guard zone! That guard was protected.',
      'Stones are replaced and the thrown stone is removed.',
    );
  } else if (thrown && hogLineViolation(thrown)) {
    thrown.inPlay = false;
    setMessage(
      'Hogged — it never crossed the far hog line.',
      'The stone is pulled. A touch more weight next time.',
    );
  }

  state.activeStoneId = -1;
  const endComplete =
    state.delivered[0] >= MATCH.stonesPerEnd &&
    state.delivered[1] >= MATCH.stonesPerEnd;
  if (endComplete) {
    finishEnd();
    return;
  }
  const nextTeam = state.turnTeam === 0 ? 1 : 0;
  // Keep the settle message visible a beat before the next call.
  const settleMessage = state.message;
  const settleSub = state.subMessage;
  beginTurn(nextTeam);
  if (illegal || (thrown && hogLineViolation(thrown))) {
    setMessage(settleMessage, settleSub);
  }
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.scoringIds = scoringStoneIds(state.stones);
  if (state.end <= MATCH.ends) {
    state.scores[0][state.end - 1] = result.team === 0 ? result.points : 0;
    state.scores[1][state.end - 1] = result.team === 1 ? result.points : 0;
  }
  if (result.team >= 0) state.totals[result.team] += result.points;
  state.nextHammerTeam = nextHammer(state.hammerTeam, result);
  state.endHeadline = result.team === -1
    ? 'BLANK END'
    : `${TEAMS[result.team].name} SCORES ${result.points}`;
  state.endDetail = describeEndResult(result, TEAMS.map((t) => t.name)) +
    (result.team === 0
      ? ' The lanterns approve.'
      : result.team === 1
        ? ' The hammer comes to you.'
        : ' Last rock stays where it is.');
  state.phase = 'endSummary';
  setMessage(
    `End ${state.end}: ${state.endHeadline.toLowerCase()}.`,
    `Match score — Ember ${state.totals[0]}, Frost ${state.totals[1]}.`,
  );
  if (result.team === 0) audio.chime(result.points);
}

function advanceAfterEnd() {
  const matchDecided = state.end >= MATCH.ends && state.totals[0] !== state.totals[1];
  if (matchDecided) {
    state.winner = state.totals[0] > state.totals[1] ? 0 : 1;
    state.phase = 'matchEnd';
    setMessage(
      `${TEAMS[state.winner].name} wins ${state.totals[0]}–${state.totals[1]}.`,
      state.winner === 0 ? 'Champions of the Aurora Rink.' : 'Frost keeps the trophy — this time.',
    );
    if (state.winner === 0) audio.chime(3);
    return;
  }
  const nextEnd = state.end + 1;
  startEnd(nextEnd, state.nextHammerTeam);
  setMessage(
    nextEnd > MATCH.ends
      ? 'Extra end — winner takes the match.'
      : `End ${nextEnd} — ${TEAMS[state.hammerTeam].name} holds the hammer.`,
    countingText(),
  );
  if (state.turnTeam === 0) {
    setMessage(state.message, 'Mouse aims the broom · Q/E turn · hold and release for weight.');
  }
}

function spawnIceChips(x, y, impulse) {
  const count = Math.min(16, 4 + Math.floor(impulse / 18));
  for (let i = 0; i < count; i++) {
    const angle = rng.next() * Math.PI * 2;
    const speed = rng.range(24, 95);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: rng.range(0.35, 0.8),
      size: rng.range(1.4, 3.2),
      color: '#ffffff',
    });
  }
}

function updateSliding(dt) {
  slideTime += dt;
  const active = state.stones.find((s) => s.id === state.activeStoneId);
  // Sweeping: holding gives a strong brush; mashing pushes it harder.
  if (state.activeTeam === 0) {
    const target = sweepHeld ? 0.68 : 0;
    state.sweepPower += (target - state.sweepPower) * Math.min(1, dt * 7);
    if (!sweepHeld) state.sweepPower = Math.max(0, state.sweepPower - dt * 0.5);
  } else if (active) {
    const target = aiSweepPlan(slideTime, active);
    state.sweepPower += (target - state.sweepPower) * Math.min(1, dt * 5);
  }
  state.sweepPower = Math.max(0, Math.min(1, state.sweepPower));
  state.sweepersVisible = Boolean(active && active.inPlay && state.sweepPower > 0.12);

  const sweep = active && state.sweepPower > 0.03
    ? { stoneId: active.id, power: state.sweepPower }
    : null;
  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  const subDt = dt / steps;
  let fastest = 0;
  for (let i = 0; i < steps; i++) {
    const events = stepStones(state.stones, subDt, sweep);
    for (const event of events) {
      audio.clack(event.impulse);
      spawnIceChips(event.x, event.y, event.impulse);
    }
  }
  for (const stone of state.stones) {
    if (stone.inPlay) fastest = Math.max(fastest, stoneSpeed(stone));
  }
  audio.setSlideLevel(fastest);
  audio.setSweepLevel(state.sweepPower, state.sweepersVisible);

  // Brush marks ahead of the stone while the sweepers work.
  brushTimer -= dt;
  if (active && active.inPlay && state.sweepPower > 0.15 && stoneSpeed(active) > 42 && brushTimer <= 0) {
    brushTimer = 0.045;
    const speed = stoneSpeed(active);
    state.brushTrail.push({
      x: active.x + (active.vx / speed) * 32,
      y: active.y + (active.vy / speed) * 32,
      angle: Math.atan2(active.vy, active.vx),
      life: 1,
      team: active.team,
    });
    if (state.brushTrail.length > 240) state.brushTrail.shift();
  }

  if (slideTime > 0.7 && !anyStoneMoving(state.stones)) settleShot();
}

function update(dt) {
  state.time += dt;
  for (const mark of state.brushTrail) mark.life -= dt * 0.14;
  state.brushTrail = state.brushTrail.filter((mark) => mark.life > 0.02);
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.92;
    particle.vy *= 0.92;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.phase === 'aim') {
    if (state.charging) {
      state.chargeTime += dt;
      const cycle = (state.chargeTime / 1.55) % 2;
      const triangle = cycle < 1 ? cycle : 2 - cycle;
      state.aimSpeed = ICE.minWeight + (ICE.maxWeight - ICE.minWeight) * triangle;
    }
    refreshAimPath();
  } else if (state.phase === 'aiThink') {
    aiTimer -= dt;
    if (aiTimer <= 0 && plannedAiShot) {
      deliver(1, plannedAiShot.angle, plannedAiShot.speed, plannedAiShot.turn);
    }
  } else if (state.phase === 'sliding') {
    updateSliding(dt);
  }
}

function setTurn(turn) {
  if (state.turnChoice === turn) return;
  state.turnChoice = turn;
  // Mirror the broom so the new curl still bends toward the house.
  state.aimY = SHEET.centerY * 2 - state.aimY;
  audio.click();
  if (state.phase === 'aim') refreshAimPath();
}

function pressButton(id) {
  audio.ensureStarted();
  audio.click();
  if (id === 'start' || id === 'again') startMatch();
  else if (id === 'nextEnd') advanceAfterEnd();
  else if (id === 'turnIn') setTurn(1);
  else if (id === 'turnOut') setTurn(-1);
  else if (id.startsWith('difficulty')) {
    state.difficulty = Number(id.slice('difficulty'.length));
    setMessage(
      `Frost skip: ${DIFFICULTIES[state.difficulty].name}.`,
      DIFFICULTIES[state.difficulty].blurb + '. Press START MATCH when ready.',
    );
  }
}

function beginCharge() {
  if (state.phase !== 'aim' || state.charging) return;
  audio.ensureStarted();
  state.charging = true;
  state.chargeTime = 0;
  state.aimSpeed = ICE.minWeight;
}

function releaseCharge() {
  if (state.phase !== 'aim' || !state.charging) return;
  deliver(0, aimAngle(), state.aimSpeed, state.turnChoice);
}

function mashSweep() {
  if (state.phase === 'sliding' && state.activeTeam === 0) {
    state.sweepPower = Math.min(1, state.sweepPower + 0.2);
  }
}

input = bindInput(canvas, {
  onPointerMove(point) {
    if (state.phase === 'aim' && point.y < 640) {
      state.aimX = Math.max(740, Math.min(1185, point.x));
      state.aimY = Math.max(SHEET.centerY - 235, Math.min(SHEET.centerY + 235, point.y));
    }
  },
  onPointerDown(point) {
    audio.ensureStarted();
    const id = buttonAt(state.buttons, point);
    if (id) {
      pressButton(id);
      return;
    }
    if (state.phase === 'aim') beginCharge();
    else if (state.phase === 'sliding') {
      sweepHeld = true;
      mashSweep();
    }
  },
  onPointerUp() {
    sweepHeld = false;
    releaseCharge();
  },
  onKeyDown(key) {
    audio.ensureStarted();
    if (key === 'h') state.help = !state.help;
    else if (key === 'p' || key === 'escape') state.paused = !state.paused;
    else if (key === 'm') {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      setMessage(state.muted ? 'Sound off.' : 'Sound on.', state.subMessage);
    } else if (key === 'r') startMatch();
    else if (key === 'q') setTurn(-1);
    else if (key === 'e') setTurn(1);
    else if (key === 'arrowleft' || key === 'arrowup') {
      state.aimY = Math.max(SHEET.centerY - 235, state.aimY - 7);
    } else if (key === 'arrowright' || key === 'arrowdown') {
      state.aimY = Math.min(SHEET.centerY + 235, state.aimY + 7);
    } else if (key === ' ') {
      if (state.phase === 'aim') beginCharge();
      else if (state.phase === 'sliding') {
        sweepHeld = true;
        mashSweep();
      } else if (state.phase === 'title') startMatch();
      else if (state.phase === 'endSummary') advanceAfterEnd();
      else if (state.phase === 'matchEnd') startMatch();
    } else if (['1', '2', '3'].includes(key) && state.phase === 'title') {
      pressButton(`difficulty${Number(key) - 1}`);
    } else if (key === 'enter') {
      if (state.phase === 'title' || state.phase === 'matchEnd') startMatch();
      else if (state.phase === 'endSummary') advanceAfterEnd();
    }
  },
  onKeyUp(key) {
    if (key === ' ') {
      sweepHeld = false;
      releaseCharge();
    }
  },
  onBlur() {
    sweepHeld = false;
  },
});

const shotName = query.get('shot');
if (shotName && applyShotScene(state, shotName)) {
  if (state.phase === 'aim') refreshAimPath();
} else {
  setupTitleSheet();
}

const fallback = document.getElementById('fallback');
if (fallback) fallback.textContent =
  'Mouse aims · hold & release for weight · sweep with Space · H help · P pause · R restart · M mute';

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.033, Math.max(0, (now - lastTimestamp) / 1000));
  lastTimestamp = now;
  if (!state.paused && !state.help && !state.shotMode) update(dt);
  drawScene(ctx, state, assets);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for automated playtests: read the sheet, start a match,
// or deliver a stone exactly as the controls would.
window.__curling = {
  state() {
    return {
      phase: state.phase,
      end: state.end,
      hammerTeam: state.hammerTeam,
      totals: [...state.totals],
      delivered: [...state.delivered],
      turnTeam: state.turnTeam,
      counting: countingStones(state.stones),
      stones: state.stones.filter((s) => s.inPlay).map((s) => ({
        team: s.team,
        x: Math.round(s.x),
        y: Math.round(s.y),
        speed: Math.round(stoneSpeed(s)),
      })),
      message: state.message,
    };
  },
  startMatch,
  deliverForTest(angle, speed, turn) {
    if (state.phase === 'aim') deliver(0, angle, speed, turn);
  },
  advanceAfterEnd,
};
