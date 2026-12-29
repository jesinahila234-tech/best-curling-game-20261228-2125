// Curling rules as Lantern Ice plays them: what is in the house, who is
// counting, when an end is blank, and the free-guard zone that lets a
// guard survive the opening stones. Kept apart from physics so the
// scoreboard, the AI and the end summary all read the same truth.

import { MATCH, SHEET } from './config.js';

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centerY);
}

// Any part of the stone over the twelve-foot ring is in the house.
export function stoneInHouse(stone) {
  return stone.inPlay && distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius - 2;
}

// Stones in the house, closest first, each tagged with its distance.
export function houseStones(stones) {
  return stones
    .filter(stoneInHouse)
    .map((stone) => ({ stone, dist: distanceToButton(stone) }))
    .sort((a, b) => a.dist - b.dist);
}

// The team holding shot stone, or -1 for an empty house.
export function shotTeam(stones) {
  const ranked = houseStones(stones);
  return ranked.length ? ranked[0].stone.team : -1;
}

// How many each team is counting right now: [emberCount, frostCount],
// one of which is always zero. Only one rink ever counts.
export function countingStones(stones) {
  const ranked = houseStones(stones);
  const counts = [0, 0];
  if (!ranked.length) return counts;
  const holder = ranked[0].stone.team;
  for (const entry of ranked) {
    if (entry.stone.team !== holder) break;
    counts[holder] += 1;
  }
  return counts;
}

// The stones that would score if the end stopped now (for highlighting).
export function scoringStoneIds(stones) {
  const ranked = houseStones(stones);
  const ids = new Set();
  if (!ranked.length) return ids;
  const holder = ranked[0].stone.team;
  for (const entry of ranked) {
    if (entry.stone.team !== holder) break;
    ids.add(entry.stone.id);
  }
  return ids;
}

// Score a finished end. Returns { team, points } with team -1 for a blank.
export function scoreEnd(stones) {
  const counts = countingStones(stones);
  if (counts[0] > 0) return { team: 0, points: counts[0] };
  if (counts[1] > 0) return { team: 1, points: counts[1] };
  return { team: -1, points: 0 };
}

// A guard: in play, between the far hog line and the tee line, and not
// in the house. Early in the end the free-guard zone protects these.
export function isGuardStone(stone) {
  return (
    stone.inPlay &&
    stone.x > SHEET.farHogX &&
    stone.x < SHEET.teeX &&
    !stoneInHouse(stone)
  );
}

export function freeGuardZoneActive(deliveriesSoFar) {
  return deliveriesSoFar < MATCH.freeGuardDeliveries;
}

// Did this shot illegally remove a protected guard? `before` is the
// snapshot of stone positions taken before the delivery; the guard must
// have been in the zone then and be out of play now, knocked there by
// the other rink during the protected opening stones.
export function illegallyRemovedGuard(before, after, throwingTeam, deliveriesSoFar) {
  if (!freeGuardZoneActive(deliveriesSoFar)) return null;
  for (const was of before) {
    if (was.team === throwingTeam) continue;
    if (!isGuardStone(was)) continue;
    const now = after.find((s) => s.id === was.id);
    if (now && !now.inPlay) return was;
  }
  return null;
}

// A delivered stone that stops short of the far hog line without having
// touched another stone never arrived: it is pulled from play.
export function hogLineViolation(stone) {
  return (
    stone.inPlay &&
    !stone.touchedStone &&
    stone.x + SHEET.stoneRadius < SHEET.farHogX
  );
}

// Who throws first in an end: the rink without the hammer.
export function firstThrower(hammerTeam) {
  return hammerTeam === 0 ? 1 : 0;
}

// Next hammer after an end: the rink that did not score takes it; a
// blank end keeps the hammer where it was.
export function nextHammer(hammerTeam, endResult) {
  if (endResult.team === -1) return hammerTeam;
  return endResult.team === 0 ? 1 : 0;
}

export function describeEndResult(endResult, teamNames) {
  if (endResult.team === -1) return 'Blank end — the hammer stays put.';
  const name = teamNames[endResult.team];
  return endResult.points === 1
    ? `${name} takes one.`
    : `${name} scores ${endResult.points}.`;
}
