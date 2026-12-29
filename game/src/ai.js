// The Frost skip. Before every delivery it lays out the shots a real skip
// would call — guards, draws around cover, freezes, take-outs, peels —
// plays each one out on the same physics the player faces, values the
// sheet it leaves behind, and calls the best. Difficulty is execution
// noise, never a different rulebook.

import { SHEET, weightToReach } from './config.js';
import { simulateShot, solveAimAngle, stoneSpeed } from './physics.js';
import {
  countingStones,
  distanceToButton,
  houseStones,
  illegallyRemovedGuard,
  isGuardStone,
  shotTeam,
  stoneInHouse,
} from './rules.js';

// Value of a sheet from one rink's point of view. Counting stones matter
// most; then shot stone, cover, and guards that make the next shot hard.
export function evaluatePosition(stones, team, context = {}) {
  const foe = team === 0 ? 1 : 0;
  const counts = countingStones(stones);
  let value = (counts[team] - counts[foe]) * 100;
  const ranked = houseStones(stones);
  if (ranked.length) {
    value += ranked[0].stone.team === team ? 26 : -26;
    for (const entry of ranked) {
      const closeness = Math.exp(-entry.dist / 95) * 30;
      value += entry.stone.team === team ? closeness : -closeness;
    }
  }
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    if (isGuardStone(stone)) {
      // A centre guard is a door; a corner guard is a wall to hide behind.
      const centrality = 1 - Math.min(1, Math.abs(stone.y - SHEET.centerY) / 190);
      let guardValue = 7 + centrality * 10;
      // Early with the hammer, a guard builds the end; without it, it
      // spoils theirs. Either way the opening stones love cover.
      if (context.deliveries !== undefined && context.deliveries < 4) guardValue += 9;
      value += stone.team === team ? guardValue : -guardValue;
      // Cover: a counting stone hiding behind its own guard is gold.
      for (const entry of ranked) {
        if (entry.stone.team !== stone.team) continue;
        const behind =
          entry.stone.x > stone.x && Math.abs(entry.stone.y - stone.y) < 46;
        if (behind) value += stone.team === team ? 16 : -16;
      }
    } else if (stoneInHouse(stone)) {
      value += stone.team === team ? 3 : -3;
    }
  }
  // With the hammer and stones running out, a blank keeps last rock:
  // nudge the skip away from settling for one when the house is empty.
  if (context.hammerTeam === team && context.stonesLeftMine <= 2 && counts[team] === 1) {
    value -= 14;
  }
  // Without hammer late in the end, forcing one is a fine result.
  if (context.hammerTeam === foe && context.stonesLeftFoe <= 1 && counts[team] >= 1) {
    value += 12;
  }
  return value;
}

function drawCandidate(label, target, turn, call) {
  const speed = weightToReach(target.x) * 0.995;
  return {
    kind: 'draw',
    label,
    target,
    turn,
    speed,
    angle: solveAimAngle([], target, speed, turn, aiSweepPlan),
    sweep: true,
    call,
  };
}

function guardCandidate(target, turn) {
  const speed = weightToReach(target.x) * 0.995;
  return {
    kind: 'guard',
    label: 'guard',
    target,
    turn,
    speed,
    angle: solveAimAngle([], target, speed, turn, aiSweepPlan),
    sweep: true,
    call: 'Frost calls a guard — a door in front of the house.',
  };
}

function hitCandidate(targetStone, speed, turn, label, call) {
  const target = { x: targetStone.x, y: targetStone.y };
  return {
    kind: 'hit',
    label,
    target,
    turn,
    speed,
    angle: solveAimAngle([], target, speed, turn, null),
    sweep: false,
    call,
  };
}

// The Frost sweepers work a draw home once it starts to die.
export function aiSweepPlan(seconds, stone) {
  if (!stone.inPlay) return 0;
  return stoneSpeed(stone) < 205 && stone.x < SHEET.teeX + 60 ? 0.8 : 0;
}

// Every shot worth considering on this sheet, before valuing them.
export function candidateShots(stones, team, context) {
  const foe = team === 0 ? 1 : 0;
  const cy = SHEET.centerY;
  const tee = SHEET.teeX;
  const shots = [];
  const ranked = houseStones(stones);
  const foeCounting = countingStones(stones)[foe];
  const myGuards = stones.filter((s) => s.team === team && isGuardStone(s));
  const foeStonesInHouse = ranked.filter((e) => e.stone.team === foe).map((e) => e.stone);

  // Draws: to the button both ways, front and back of the house, and
  // tucked behind our own cover.
  for (const turn of [1, -1]) {
    shots.push(drawCandidate('button draw', { x: tee, y: cy }, turn,
      'Frost calls the draw to the button.'));
    shots.push(drawCandidate('front-house draw', { x: tee - 92, y: cy + turn * 34 }, turn,
      'Frost draws to the front of the house.'));
  }
  shots.push(drawCandidate('back-house draw', { x: tee + 78, y: cy - 30 }, -1,
    'Frost draws deep, to the back of the house.'));
  shots.push(drawCandidate('corner draw', { x: tee - 40, y: cy + 118 }, 1,
    'Frost draws to the corner of the house.'));
  for (const guard of myGuards.slice(0, 2)) {
    shots.push(drawCandidate('draw behind cover',
      { x: guard.x + 86, y: guard.y }, guard.y < cy ? 1 : -1,
      'Frost draws in behind the guard.'));
  }
  // Freeze onto their shot stone.
  if (ranked.length && ranked[0].stone.team === foe) {
    const shot = ranked[0].stone;
    shots.push(drawCandidate('freeze', { x: shot.x - 43, y: shot.y },
      shot.y < cy ? 1 : -1, 'Frost freezes onto shot stone.'));
  }
  // Guards: centre and corner, worth more when we count or they hold hammer.
  if (context.deliveries < 12) {
    shots.push(guardCandidate({ x: 884, y: cy }, 1));
    shots.push(guardCandidate({ x: 866, y: cy - 86 }, -1));
    shots.push(guardCandidate({ x: 866, y: cy + 86 }, 1));
  }
  // Take-outs on anything of theirs in the house, firmer when they count.
  for (const target of foeStonesInHouse.slice(0, 3)) {
    const speed = foeCounting > 0 ? 468 : 428;
    shots.push(hitCandidate(target, speed, target.y < cy ? -1 : 1, 'take-out',
      'Frost calls the take-out — hit and stay.'));
    shots.push(hitCandidate(target, speed + 62, target.y < cy ? 1 : -1, 'hit and roll',
      'Frost hits with roll weight.'));
  }
  // Peel their guard once the free-guard zone has opened.
  if (context.deliveries >= 4) {
    for (const guard of stones.filter((s) => s.team === foe && isGuardStone(s)).slice(0, 2)) {
      shots.push(hitCandidate(guard, 560, guard.y < cy ? -1 : 1, 'peel',
        'Frost peels the guard clean away.'));
    }
  }
  // A raise: bump our own front stone deeper when it sits short.
  const mineShort = stones.filter(
    (s) => s.team === team && s.inPlay && s.x > SHEET.farHogX && s.x < tee - 60 && !stoneInHouse(s),
  );
  for (const target of mineShort.slice(0, 1)) {
    shots.push(hitCandidate(target, 392, target.y < cy ? 1 : -1, 'raise',
      'Frost raises its own stone into the house.'));
  }
  return shots;
}

// Choose and return the shot Frost will throw, with execution noise
// scaled by difficulty. The plan is honest; the arm is human.
export function planAiShot(stones, team, context, rng, difficulty) {
  const candidates = candidateShots(stones, team, context);
  let best = null;
  for (const candidate of candidates) {
    const sim = simulateShot(stones, {
      team,
      angle: candidate.angle,
      speed: candidate.speed,
      turn: candidate.turn,
      sweepPlan: candidate.sweep ? aiSweepPlan : null,
    }, { dt: 1 / 100 });
    let value = evaluatePosition(sim.stones, team, context);
    // Never call a shot that breaks the free-guard rule.
    if (illegallyRemovedGuard(stones, sim.stones, team, context.deliveries)) value -= 500;
    // A hogged stone is a wasted delivery.
    if (sim.thrown.inPlay && !sim.thrown.touchedStone && sim.thrown.x < SHEET.farHogX) {
      value -= 60;
    }
    value += rng.bell(1.6);
    if (!best || value > best.value) best = { ...candidate, value };
  }
  const angle = best.angle + rng.bell(difficulty.aimNoise);
  const speed = Math.max(170, best.speed + rng.bell(difficulty.weightNoise));
  return { ...best, angle, speed, plannedValue: best.value };
}

export function describeSheet(stones, team) {
  const counts = countingStones(stones);
  const holder = shotTeam(stones);
  if (holder === -1) return 'Empty house.';
  const who = holder === team ? 'Frost counts' : 'Ember counts';
  return `${who} ${counts[holder]}.`;
}

export function nearestStoneDistance(stones, team) {
  const mine = stones.filter((s) => s.team === team && stoneInHouse(s));
  if (!mine.length) return Infinity;
  return Math.min(...mine.map(distanceToButton));
}
