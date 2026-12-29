// Stone physics: sliding friction, curl that grows as a stone slows,
// sweeping that stretches and straightens, and elastic stone-on-stone hits.
// Everything here is pure — the same step drives the live game, the aim
// preview and the Frost skip's planning, so what you see is what rests.

import { ICE, SHEET } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    turn: 1,
    angle: 0,
    spin: 0,
    inPlay: true,
    delivered: false,
    touchedStone: false,
    restTime: 0,
  };
}

export function cloneStone(stone) {
  return { ...stone };
}

export function cloneStones(stones) {
  return stones.map(cloneStone);
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyStoneMoving(stones) {
  return stones.some((s) => s.inPlay && stoneSpeed(s) > ICE.stopSpeed);
}

// How hard the ice grips the running band at this speed. A fast hit runs
// almost straight; a dying draw bends hard in its last feet.
export function curlGripAt(speed) {
  const grip = 1.18 - speed / 560;
  return Math.max(0.3, Math.min(1.05, grip));
}

// Advance every moving stone by dt. `sweep` is { stoneId, power } or null:
// sweeping warms the pebble ahead of that one stone, cutting its friction
// and holding its line. Returns collision events for sound and sparks.
export function stepStones(stones, dt, sweep) {
  const events = [];
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const speed = stoneSpeed(stone);
    if (speed <= 0) continue;
    const swept = sweep && sweep.stoneId === stone.id ? sweep.power : 0;
    const friction = ICE.friction * (1 - ICE.sweepFrictionCut * swept);
    const curl =
      stone.turn * ICE.curlGrip * curlGripAt(speed) * (1 - ICE.sweepCurlCut * swept);
    // Lateral direction, ninety degrees clockwise from travel.
    const px = -stone.vy / speed;
    const py = stone.vx / speed;
    stone.vx += px * curl * dt;
    stone.vy += py * curl * dt;
    const afterCurl = stoneSpeed(stone);
    const slowed = Math.max(0, afterCurl - friction * dt);
    if (slowed <= ICE.stopSpeed && afterCurl < 26) {
      stone.vx = 0;
      stone.vy = 0;
    } else {
      const scale = slowed / afterCurl;
      stone.vx *= scale;
      stone.vy *= scale;
    }
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt + stone.turn * stoneSpeed(stone) * dt * 0.0035;
    stone.spin *= Math.max(0, 1 - 1.4 * dt);
    retireStoneIfOut(stone);
  }
  resolveCollisions(stones, events);
  return events;
}

// A stone is out when it is fully past the back line, touches a side
// line, or somehow comes back behind the hack.
export function retireStoneIfOut(stone) {
  const r = SHEET.stoneRadius;
  const sideLimit = SHEET.height / 2 - 4;
  if (
    stone.x - r > SHEET.backX + 26 ||
    Math.abs(stone.y - SHEET.centerY) > sideLimit ||
    stone.x + r < SHEET.hackX - 90
  ) {
    stone.inPlay = false;
    stone.vx = 0;
    stone.vy = 0;
    return true;
  }
  return false;
}

function resolveCollisions(stones, events) {
  const diameter = SHEET.stoneRadius * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      if (stoneSpeed(a) === 0 && stoneSpeed(b) === 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq >= diameter * diameter || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      // Push the pair apart so they never rest inside each other.
      const overlap = (diameter - dist) / 2 + 0.01;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      // Equal masses: exchange the normal velocity, less the clack loss.
      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal < 0) {
        const impulse = (-(1 + ICE.restitution) * relNormal) / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        // A whisper of tangential drag and spin transfer, as granite does.
        const tx = -ny;
        const ty = nx;
        const relTangent = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
        a.vx += relTangent * 0.03 * tx;
        a.vy += relTangent * 0.03 * ty;
        b.vx -= relTangent * 0.03 * tx;
        b.vy -= relTangent * 0.03 * ty;
        a.spin += relTangent * 0.004;
        b.spin -= relTangent * 0.004;
        a.touchedStone = true;
        b.touchedStone = true;
        events.push({
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          impulse: Math.abs(relNormal),
          aId: a.id,
          bId: b.id,
        });
      }
      retireStoneIfOut(a);
      retireStoneIfOut(b);
    }
  }
}

// Release a fresh stone from the hack along `angle` at `speed`.
export function releaseStone(team, angle, speed, turn) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.turn = turn;
  stone.delivered = true;
  stone.angle = angle + (turn > 0 ? -0.5 : 0.5);
  return stone;
}

// Play a whole shot out on a clone of the sheet. Used for the aim preview
// (path dots), for the AI's candidate shots, and by the tests. `sweepPlan`
// may be a constant power or a function (seconds, stone) -> power.
export function simulateShot(stones, shot, options = {}) {
  const dt = options.dt || 1 / 120;
  const world = cloneStones(stones.filter((s) => s.inPlay));
  const thrown = releaseStone(shot.team, shot.angle, shot.speed, shot.turn);
  thrown.id = -1;
  world.push(thrown);
  const path = [{ x: thrown.x, y: thrown.y }];
  let firstHitId = null;
  let time = 0;
  let sincePathPoint = 0;
  while (time < 16 && anyStoneMoving(world)) {
    let power = 0;
    if (typeof shot.sweepPlan === 'function') power = shot.sweepPlan(time, thrown);
    else if (typeof shot.sweepPlan === 'number') power = shot.sweepPlan;
    const events = stepStones(world, dt, power > 0 ? { stoneId: thrown.id, power } : null);
    for (const event of events) {
      if (firstHitId === null && (event.aId === thrown.id || event.bId === thrown.id)) {
        firstHitId = event.aId === thrown.id ? event.bId : event.aId;
      }
    }
    time += dt;
    sincePathPoint += dt;
    if (sincePathPoint >= 0.09 && thrown.inPlay) {
      path.push({ x: thrown.x, y: thrown.y });
      sincePathPoint = 0;
    }
  }
  if (thrown.inPlay) path.push({ x: thrown.x, y: thrown.y });
  return { stones: world, thrown, path, firstHitId, seconds: time };
}

// Find the release angle that carries a stone of this weight and turn
// through a target point, by shooting, measuring the miss sideways at the
// target's x, and correcting — the way a skip reads the ice.
export function solveAimAngle(stones, target, speed, turn, sweepPlan) {
  let angle = Math.atan2(target.y - SHEET.centerY, target.x - SHEET.hackX);
  for (let attempt = 0; attempt < 7; attempt++) {
    const sim = simulateShot(stones, { team: 0, angle, speed, turn, sweepPlan }, { dt: 1 / 90 });
    // Where did the stone cross the target's x (or come closest)?
    let best = null;
    for (const point of sim.path) {
      const gap = Math.abs(point.x - target.x);
      if (!best || gap < best.gap) best = { gap, y: point.y, x: point.x };
    }
    if (!best) break;
    const missY = target.y - best.y;
    if (Math.abs(missY) < 1.2) break;
    const run = Math.max(120, target.x - SHEET.hackX);
    angle += Math.atan2(missY, run) * 0.92;
  }
  return angle;
}
