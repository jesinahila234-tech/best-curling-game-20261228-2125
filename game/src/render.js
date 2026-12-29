// Drawing Lantern Ice: an aurora-night rink seen from above, with the
// house, both rinks' stones, brush trails, sweepers and a scoreboard in
// the sport's own spirit — ends across the top, hammer marked, stones
// remaining as pips. All art is code; there are no image files.

import { ICE, MATCH, SHEET, TEAMS, VIEW, WEIGHT_BANDS, weightBandName } from './config.js';
import { countingStones, houseStones } from './rules.js';
import { makeRng } from './rng.js';

const INK = '#eaf3ff';
const DIM = 'rgba(205,226,255,0.72)';
const PANEL = 'rgba(7,20,40,0.92)';
const PANEL_EDGE = 'rgba(140,190,255,0.35)';

export function createRinkAssets() {
  return {
    ice: paintIceTexture(),
    stars: scatterStars(),
    lanterns: lanternPositions(),
  };
}

function paintIceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET.width;
  canvas.height = SHEET.height;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, SHEET.width, SHEET.height);
  gradient.addColorStop(0, '#e8f4fb');
  gradient.addColorStop(0.45, '#d3e9f6');
  gradient.addColorStop(1, '#bcdcf0');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);
  // Pebbling: thousands of frozen droplets catch the lantern light.
  const rng = makeRng(987654);
  for (let i = 0; i < 5200; i++) {
    const x = rng.next() * SHEET.width;
    const y = rng.next() * SHEET.height;
    const r = 0.7 + rng.next() * 1.7;
    ctx.fillStyle = rng.next() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(120,170,210,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint skate and broom scratches along the sheet.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 90; i++) {
    const y = rng.next() * SHEET.height;
    const x = rng.next() * SHEET.width * 0.8;
    const len = 40 + rng.next() * 190;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y + rng.range(-7, 7), x + len, y + rng.range(-4, 4));
    ctx.stroke();
  }
  // A soft sheen down the middle where stones run.
  const sheen = ctx.createLinearGradient(0, SHEET.height * 0.28, 0, SHEET.height * 0.72);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, SHEET.height * 0.28, SHEET.width, SHEET.height * 0.44);
  return canvas;
}

function scatterStars() {
  const rng = makeRng(424242);
  const stars = [];
  for (let i = 0; i < 150; i++) {
    stars.push({ x: rng.next() * VIEW.width, y: rng.next() * VIEW.height, r: 0.6 + rng.next() * 1.5, tw: rng.next() * 6.28 });
  }
  return stars;
}

function lanternPositions() {
  const lanterns = [];
  for (let i = 0; i < 15; i++) {
    const x = 70 + i * 81;
    lanterns.push({ x, y: SHEET.y - 17, team: i % 2 });
    lanterns.push({ x: x + 40, y: SHEET.y + SHEET.height + 17, team: (i + 1) % 2 });
  }
  return lanterns;
}

export function drawScene(ctx, state, assets) {
  state.buttons = [];
  drawNightBackdrop(ctx, state, assets);
  drawSheet(ctx, state, assets);
  drawBrushTrail(ctx, state);
  if (state.phase === 'aim') drawAimPreview(ctx, state);
  drawStoneShadows(ctx, state);
  drawStones(ctx, state);
  if (state.phase === 'aim') {
    drawStone(ctx, {
      team: 0, x: SHEET.hackX, y: SHEET.centerY,
      angle: state.turnChoice > 0 ? -0.5 : 0.5, id: -99,
    }, state, false);
  }
  drawPeople(ctx, state);
  drawParticles(ctx, state);
  drawTopHud(ctx, state);
  drawBottomDeck(ctx, state);
  if (state.phase === 'title') drawTitleOverlay(ctx, state);
  if (state.phase === 'endSummary') drawEndSummary(ctx, state);
  if (state.phase === 'matchEnd') drawMatchEnd(ctx, state);
  if (state.help) drawHelpOverlay(ctx, state);
  if (state.paused && !state.help) drawPausedOverlay(ctx);
}

function drawNightBackdrop(ctx, state, assets) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0a1d3d');
  sky.addColorStop(0.55, '#071630');
  sky.addColorStop(1, '#040b1a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const star of assets.stars) {
    const alpha = 0.35 + 0.3 * Math.sin(state.time * 1.7 + star.tw);
    ctx.fillStyle = `rgba(220,238,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Aurora ribbons over the north end of the rink.
  const ribbons = [
    { color: 'rgba(64,224,170,0.16)', base: 26, amp: 20, speed: 0.24 },
    { color: 'rgba(64,180,255,0.13)', base: 52, amp: 26, speed: 0.17 },
    { color: 'rgba(170,110,255,0.10)', base: 82, amp: 18, speed: 0.31 },
  ];
  for (const ribbon of ribbons) {
    ctx.fillStyle = ribbon.color;
    ctx.beginPath();
    ctx.moveTo(0, ribbon.base + 46);
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = ribbon.base + Math.sin(x * 0.004 + state.time * ribbon.speed) * ribbon.amp;
      ctx.lineTo(x, y);
    }
    for (let x = VIEW.width; x >= 0; x -= 32) {
      const y = ribbon.base + 52 + Math.sin(x * 0.004 + state.time * ribbon.speed + 0.7) * ribbon.amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  drawLanternStrings(ctx, state, assets);
}

function drawLanternStrings(ctx, state, assets) {
  ctx.strokeStyle = 'rgba(180,210,255,0.28)';
  ctx.lineWidth = 1.4;
  for (const y of [SHEET.y - 17, SHEET.y + SHEET.height + 17]) {
    ctx.beginPath();
    ctx.moveTo(30, y - 7);
    ctx.quadraticCurveTo(VIEW.width / 2, y + 9, VIEW.width - 30, y - 7);
    ctx.stroke();
  }
  for (const lantern of assets.lanterns) {
    const team = TEAMS[lantern.team];
    const flicker = 0.82 + 0.18 * Math.sin(state.time * 3.1 + lantern.x * 0.37);
    const glow = ctx.createRadialGradient(lantern.x, lantern.y, 1, lantern.x, lantern.y, 26);
    glow.addColorStop(0, team.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.34 * flicker;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lantern.x, lantern.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = team.pale;
    ctx.beginPath();
    ctx.ellipse(lantern.x, lantern.y, 6.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.deep;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lantern.x - 4, lantern.y - 8);
    ctx.lineTo(lantern.x + 4, lantern.y - 8);
    ctx.moveTo(lantern.x - 4, lantern.y + 8);
    ctx.lineTo(lantern.x + 4, lantern.y + 8);
    ctx.stroke();
  }
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSheet(ctx, state, assets) {
  // Wooden boards around the ice.
  const board = ctx.createLinearGradient(0, SHEET.y - 14, 0, SHEET.y + SHEET.height + 14);
  board.addColorStop(0, '#5b3a22');
  board.addColorStop(0.5, '#7a4e2c');
  board.addColorStop(1, '#4c2f1a');
  ctx.fillStyle = board;
  roundedRect(ctx, SHEET.x - 13, SHEET.y - 13, SHEET.width + 26, SHEET.height + 26, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,150,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  roundedRect(ctx, SHEET.x, SHEET.y, SHEET.width, SHEET.height, 10);
  ctx.clip();
  ctx.drawImage(assets.ice, SHEET.x, SHEET.y);
  drawIcePaintings(ctx);
  drawHouse(ctx);
  drawSheetLines(ctx);
  ctx.restore();

  ctx.strokeStyle = 'rgba(230,245,255,0.75)';
  ctx.lineWidth = 2.5;
  roundedRect(ctx, SHEET.x, SHEET.y, SHEET.width, SHEET.height, 10);
  ctx.stroke();
}

// Painted under the ice: the club crest at centre sheet and a tint over
// the free-guard zone so its protection reads at a glance.
function drawIcePaintings(ctx) {
  ctx.fillStyle = 'rgba(36,86,166,0.10)';
  ctx.fillRect(SHEET.farHogX, SHEET.y + 4, SHEET.teeX - SHEET.farHogX, SHEET.height - 8);
  const cx = 585;
  const cy = SHEET.centerY;
  ctx.strokeStyle = 'rgba(36,86,166,0.28)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 104, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214,58,47,0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, 72, 0, Math.PI * 2);
  ctx.stroke();
  // A lantern at the heart of the crest.
  ctx.fillStyle = 'rgba(245,155,35,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 8, 21, 27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(184,92,7,0.55)';
  ctx.fillRect(cx - 15, cy - 40, 30, 7);
  ctx.fillRect(cx - 15, cy + 15, 30, 7);
  ctx.fillStyle = 'rgba(20,60,120,0.5)';
  ctx.font = '900 25px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANTERN ICE', cx, cy + 58);
  ctx.font = 'bold 14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('FREE-GUARD ZONE', (SHEET.farHogX + SHEET.teeX) / 2, SHEET.y + SHEET.height - 16);
}

function drawHouse(ctx) {
  const { teeX, centerY } = SHEET;
  const ringColors = ['#2456a6', '#f4f9ff', '#d63a2f'];
  SHEET.ringRadii.forEach((radius, index) => {
    ctx.fillStyle = ringColors[index];
    ctx.beginPath();
    ctx.arc(teeX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,30,60,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  // The button: a white disc with a lantern-gold heart.
  ctx.fillStyle = '#f4f9ff';
  ctx.beginPath();
  ctx.arc(teeX, centerY, SHEET.buttonRadius + 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5b921';
  ctx.beginPath();
  ctx.arc(teeX, centerY, SHEET.buttonRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,0,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.arc(teeX, centerY, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSheetLines(ctx) {
  const top = SHEET.y + 4;
  const bottom = SHEET.y + SHEET.height - 4;
  const cy = SHEET.centerY;
  ctx.lineCap = 'round';
  // Centre line the whole length of the sheet.
  ctx.strokeStyle = 'rgba(36,86,166,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.x + 8, cy);
  ctx.lineTo(SHEET.x + SHEET.width - 8, cy);
  ctx.stroke();
  // Hog lines, bold red: a stone must cross the far one to count.
  for (const x of [SHEET.nearHogX, SHEET.farHogX]) {
    ctx.strokeStyle = 'rgba(214,58,47,0.9)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  }
  // Tee line and back line through the house.
  ctx.strokeStyle = 'rgba(20,50,100,0.55)';
  ctx.lineWidth = 3.5;
  for (const x of [SHEET.teeX, SHEET.backX]) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  }
  // The hack: two footholds the thrower pushes from.
  ctx.fillStyle = '#334155';
  for (const dy of [-26, 10]) {
    roundedRect(ctx, SHEET.hackX - 26, cy + dy, 34, 15, 5);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(15,45,90,0.75)';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG', SHEET.farHogX, top + 22);
  ctx.fillText('TEE', SHEET.teeX, bottom - 10);
  ctx.fillText('BACK', SHEET.backX - 6, top + 22);
  ctx.fillText('HACK', SHEET.hackX - 8, bottom - 10);
}

// The swept sheen and brush strokes left ahead of a sliding stone.
function drawBrushTrail(ctx, state) {
  // The polished sheen the brushes leave behind, then the strokes.
  if (state.brushTrail.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    state.brushTrail.forEach((mark, index) => {
      if (index === 0) ctx.moveTo(mark.x, mark.y);
      else ctx.lineTo(mark.x, mark.y);
    });
    ctx.stroke();
  }
  for (const mark of state.brushTrail) {
    const alpha = Math.max(0, Math.min(0.85, mark.life));
    if (alpha <= 0.01) continue;
    const px = Math.cos(mark.angle + Math.PI / 2);
    const py = Math.sin(mark.angle + Math.PI / 2);
    ctx.strokeStyle = `rgba(255,255,255,${(alpha * 0.95).toFixed(3)})`;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mark.x - px * 26, mark.y - py * 26);
    ctx.lineTo(mark.x + px * 26, mark.y + py * 26);
    ctx.stroke();
    ctx.strokeStyle = TEAMS[mark.team].color;
    ctx.globalAlpha = alpha * 0.28;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(mark.x - px * 30, mark.y - py * 30);
    ctx.lineTo(mark.x + px * 30, mark.y + py * 30);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawAimPreview(ctx, state) {
  const path = state.aimPath || [];
  path.forEach((point, index) => {
    if (index === 0) return;
    const fade = Math.max(0.16, 0.95 - index / Math.max(1, path.length));
    ctx.fillStyle = `rgba(255,214,120,${fade.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, index % 3 === 0 ? 5 : 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  // The skip's broom: the target the thrower is aiming at.
  const { aimX, aimY } = state;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(aimX, aimY, 17 + Math.sin(state.time * 4) * 2.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aimX - 26, aimY);
  ctx.lineTo(aimX - 9, aimY);
  ctx.moveTo(aimX + 9, aimY);
  ctx.lineTo(aimX + 26, aimY);
  ctx.moveTo(aimX, aimY - 26);
  ctx.lineTo(aimX, aimY - 9);
  ctx.moveTo(aimX, aimY + 9);
  ctx.lineTo(aimX, aimY + 26);
  ctx.stroke();
  // Where the preview says the stone will rest, if nothing is swept.
  if (path.length > 2) {
    const rest = path[path.length - 1];
    ctx.strokeStyle = 'rgba(255,214,120,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(rest.x, rest.y, SHEET.stoneRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStoneShadows(ctx, state) {
  ctx.fillStyle = 'rgba(20,50,90,0.28)';
  for (const stone of state.stones) {
    if (!stone.inPlay) continue;
    ctx.beginPath();
    ctx.ellipse(stone.x + 5, stone.y + 7, SHEET.stoneRadius, SHEET.stoneRadius * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStones(ctx, state) {
  const ranked = houseStones(state.stones);
  const shotId = ranked.length ? ranked[0].stone.id : -1;
  for (const stone of state.stones) {
    if (!stone.inPlay) continue;
    drawStone(ctx, stone, state, stone.id === shotId);
  }
}

function drawStone(ctx, stone, state, isShot) {
  const r = SHEET.stoneRadius;
  const team = TEAMS[stone.team];
  if (isShot && state.phase !== 'title') {
    ctx.strokeStyle = 'rgba(245,185,33,0.95)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 6 + Math.sin(state.time * 3.4) * 1.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.scoringIds && state.scoringIds.has(stone.id)) {
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  const granite = ctx.createRadialGradient(
    stone.x - r * 0.35, stone.y - r * 0.4, r * 0.15,
    stone.x, stone.y, r,
  );
  granite.addColorStop(0, '#c3cad4');
  granite.addColorStop(0.55, '#8b93a1');
  granite.addColorStop(1, '#4d5563');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,25,40,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Team band around the shoulder of the stone.
  ctx.strokeStyle = team.color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8edf3';
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 10.5, 0, Math.PI * 2);
  ctx.fill();
  // The handle, turning slowly as the stone curls.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.deep;
  roundedRect(ctx, -11, -4.2, 22, 8.4, 4);
  ctx.fill();
  ctx.fillStyle = team.color;
  roundedRect(ctx, -11, -4.2, 22, 4.4, 3);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Lantern highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(stone.x - r * 0.38, stone.y - r * 0.46, r * 0.3, r * 0.16, -0.7, 0, Math.PI * 2);
  ctx.fill();
}

function drawPeople(ctx, state) {
  // The skip stands by the broom while the player aims.
  if (state.phase === 'aim') {
    drawFigure(ctx, state.aimX + 66, state.aimY + 8, TEAMS[0], Math.PI / 2, state.time, false);
    drawFigure(ctx, SHEET.hackX - 34, SHEET.centerY + 44, TEAMS[0], 0.4, state.time, false);
  }
  const active = state.stones.find((s) => s.id === state.activeStoneId && s.inPlay);
  if (active && state.sweepersVisible) {
    const speed = Math.hypot(active.vx, active.vy);
    const dirX = speed > 1 ? active.vx / speed : 1;
    const dirY = speed > 1 ? active.vy / speed : 0;
    for (const side of [-1, 1]) {
      const fx = active.x + dirX * 30 - dirY * side * 40;
      const fy = active.y + dirY * 30 + dirX * side * 40;
      drawSweeper(ctx, fx, fy, active, TEAMS[active.team], state.time, side);
    }
  }
}

// A curler from above: jacket, head with team hat, arms to the broom.
function drawFigure(ctx, x, y, team, facing, time, sweeping) {
  ctx.fillStyle = 'rgba(20,50,90,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 7, 20, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // Feet trailing behind, shoulders wide, head small: a curler from above.
  ctx.fillStyle = '#1e293b';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x - 13, y + side * 9, 8, 4.6, 0.3 * side, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = team.jacket;
  ctx.beginPath();
  ctx.ellipse(x, y, 17, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,20,40,0.5)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Team stripe across the back.
  ctx.strokeStyle = team.color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 15);
  ctx.quadraticCurveTo(x - 13, y, x - 9, y + 15);
  ctx.stroke();
  // Head with a team hat, seen from directly above.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(x + 3, y, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(x + 3, y, 7.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.pale;
  ctx.beginPath();
  ctx.arc(x + 3, y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  if (!sweeping) {
    // One arm down to the broom the skip is holding on the ice.
    ctx.strokeStyle = team.jacket;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 12);
    ctx.lineTo(x + 22, y + 26 + Math.sin(time * 2) * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 26);
    ctx.lineTo(x + 30, y + 44);
    ctx.stroke();
  }
}

function drawSweeper(ctx, x, y, stone, team, time, side) {
  const brushX = stone.x + 30;
  const brushY = stone.y + Math.sin(time * 17 + side * 2.1) * 17;
  // Broom shaft and brush head, scrubbing the ice ahead of the stone.
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(brushX, brushY);
  ctx.stroke();
  ctx.save();
  ctx.translate(brushX, brushY);
  ctx.rotate(0.5);
  ctx.fillStyle = team.deep;
  roundedRect(ctx, -5, -17, 10, 34, 4);
  ctx.fill();
  ctx.fillStyle = team.pale;
  for (let i = -14; i <= 14; i += 5) ctx.fillRect(-6.5, i, 3, 3.4);
  ctx.restore();
  drawFigure(ctx, x, y, team, Math.atan2(stone.y - y, stone.x - x), time, true);
  ctx.strokeStyle = team.jacket;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo((x + brushX) / 2, (y + brushY) / 2);
  ctx.stroke();
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life));
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PANEL;
  roundedRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawHammerIcon(ctx, x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  roundedRect(ctx, -3, -2, 6, 20, 3);
  ctx.fill();
  roundedRect(ctx, -11, -12, 22, 11, 3);
  ctx.fill();
  ctx.restore();
}

function drawTopHud(ctx, state) {
  // Wordmark.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '900 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('LANTERN ICE', 36, 48);
  ctx.fillStyle = DIM;
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('AURORA CURLING CLUB', 38, 72);
  ctx.fillStyle = 'rgba(205,226,255,0.55)';
  ctx.font = '14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Ember (you) vs Frost · 4 ends · hammer throws last', 38, 94);

  // End and hammer, centre stage.
  const counts = countingStones(state.stones);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '900 40px "Trebuchet MS", Verdana, sans-serif';
  const endLabel = state.end > MATCH.ends ? `EXTRA END` : `END ${state.end} OF ${MATCH.ends}`;
  ctx.fillText(endLabel, 565, 52);
  const hammerTeam = TEAMS[state.hammerTeam];
  ctx.fillStyle = hammerTeam.color;
  roundedRect(ctx, 458, 60, 214, 34, 17);
  ctx.fill();
  drawHammerIcon(ctx, 482, 76, 0.95, '#12233f');
  ctx.fillStyle = '#12233f';
  ctx.font = '900 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${hammerTeam.name} HAMMER`, 586, 84);
  ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  if (counts[0] > 0) {
    ctx.fillStyle = TEAMS[0].color;
    ctx.fillText(`EMBER COUNTING ${counts[0]}`, 565, 117);
  } else if (counts[1] > 0) {
    ctx.fillStyle = TEAMS[1].color;
    ctx.fillText(`FROST COUNTING ${counts[1]}`, 565, 117);
  } else {
    ctx.fillStyle = DIM;
    ctx.fillText('HOUSE EMPTY — FIRST STONE SETS THE END', 565, 117);
  }

  drawScoreboard(ctx, state);
}

function drawScoreboard(ctx, state) {
  const x = 792;
  const y = 16;
  const w = 452;
  const h = 112;
  panel(ctx, x, y, w, h, 14);
  const labelW = 142;
  const colW = (w - labelW - 62) / MATCH.ends;
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = DIM;
  for (let end = 1; end <= MATCH.ends; end++) {
    ctx.fillText(String(end), x + labelW + colW * (end - 0.5), y + 24);
  }
  ctx.fillText('TOTAL', x + w - 31, y + 24);
  TEAMS.forEach((team, teamIndex) => {
    const rowY = y + 34 + teamIndex * 40;
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(x + 22, rowY + 13, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '900 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(team.name, x + 40, rowY + 21);
    if (state.hammerTeam === teamIndex) drawHammerIcon(ctx, x + labelW - 16, rowY + 13, 0.8, '#ffd34d');
    ctx.textAlign = 'center';
    ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
    for (let end = 1; end <= MATCH.ends; end++) {
      const value = state.scores[teamIndex][end - 1];
      const isCurrent = end === state.end && state.phase !== 'matchEnd';
      if (isCurrent) {
        ctx.fillStyle = 'rgba(255,211,77,0.18)';
        roundedRect(ctx, x + labelW + colW * (end - 1) + 3, rowY - 2, colW - 6, 34, 7);
        ctx.fill();
      }
      ctx.fillStyle = value === null || value === undefined ? 'rgba(205,226,255,0.35)' : INK;
      ctx.fillText(value === null || value === undefined ? '·' : String(value),
        x + labelW + colW * (end - 0.5), rowY + 23);
    }
    ctx.fillStyle = team.color;
    ctx.font = '900 32px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(String(state.totals[teamIndex]), x + w - 31, rowY + 25);
  });
}

function drawStonePips(ctx, state, x, y) {
  TEAMS.forEach((team, teamIndex) => {
    ctx.fillStyle = team.color;
    ctx.font = '900 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(team.short, x, y + teamIndex * 24 + 5);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      const remaining = i >= state.delivered[teamIndex];
      ctx.beginPath();
      ctx.arc(x + 46 + i * 19, y + teamIndex * 24, 7, 0, Math.PI * 2);
      if (remaining) {
        ctx.fillStyle = team.color;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(205,226,255,0.35)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    if (state.turnTeam === teamIndex && (state.phase === 'aim' || state.phase === 'aiThink')) {
      ctx.fillStyle = '#ffd34d';
      ctx.font = '900 15px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('◀ TO THROW', x + 46 + MATCH.stonesPerEnd * 19 + 8, y + teamIndex * 24 + 5);
    }
  });
}

function registerButton(state, id, x, y, w, h) {
  state.buttons.push({ id, x, y, w, h });
}

function drawButton(ctx, state, id, x, y, w, h, label, options = {}) {
  registerButton(state, id, x, y, w, h);
  ctx.fillStyle = options.fill || 'rgba(30,64,110,0.95)';
  roundedRect(ctx, x, y, w, h, 11);
  ctx.fill();
  ctx.strokeStyle = options.edge || PANEL_EDGE;
  ctx.lineWidth = options.active ? 3.4 : 1.6;
  ctx.stroke();
  ctx.fillStyle = options.text || INK;
  ctx.font = `900 ${options.size || 18}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + (options.size || 18) * 0.36);
}

function drawBottomDeck(ctx, state) {
  panel(ctx, 36, 656, 1208, 130, 16);
  drawStonePips(ctx, state, 58, 690);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '900 25px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.message, 58, 756);
  ctx.fillStyle = DIM;
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.subMessage, 58, 780);

  if (state.phase === 'aim') drawAimControls(ctx, state);
  else if (state.phase === 'sliding') drawSweepControls(ctx, state);
  else if (state.phase === 'aiThink') drawAiThinking(ctx, state);
  else if (state.phase === 'title') {
    drawButton(ctx, state, 'start', 952, 700, 252, 58, '▶  START MATCH', {
      fill: '#b85c07', edge: '#ffd9a0', size: 22,
    });
  } else if (state.phase === 'endSummary') {
    drawButton(ctx, state, 'nextEnd', 952, 700, 252, 58, 'NEXT END  ▶', {
      fill: '#0b6e7d', edge: '#b5f2f7', size: 22,
    });
  } else if (state.phase === 'matchEnd') {
    drawButton(ctx, state, 'again', 952, 700, 252, 58, '↻  PLAY AGAIN', {
      fill: '#b85c07', edge: '#ffd9a0', size: 22,
    });
  }
}

function drawAimControls(ctx, state) {
  const x = 700;
  const y = 700;
  const w = 504;
  // Turn choice.
  drawButton(ctx, state, 'turnOut', x, 668, 150, 40, '↺ OUT-TURN', {
    active: state.turnChoice === -1,
    fill: state.turnChoice === -1 ? '#7c3a06' : 'rgba(30,64,110,0.95)',
    size: 16,
  });
  drawButton(ctx, state, 'turnIn', x + 162, 668, 150, 40, 'IN-TURN ↻', {
    active: state.turnChoice === 1,
    fill: state.turnChoice === 1 ? '#7c3a06' : 'rgba(30,64,110,0.95)',
    size: 16,
  });
  ctx.fillStyle = DIM;
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Q / E turn · mouse aims the broom', x + 326, 694);
  // Weight meter with named bands.
  const meterY = y + 22;
  ctx.fillStyle = 'rgba(10,28,54,0.95)';
  roundedRect(ctx, x, meterY, w, 30, 9);
  ctx.fill();
  const speedToX = (speed) => x + ((speed - ICE.minWeight) / (ICE.maxWeight - ICE.minWeight)) * w;
  for (const band of WEIGHT_BANDS) {
    ctx.fillStyle = band.color;
    ctx.globalAlpha = 0.82;
    const bx = speedToX(band.from);
    roundedRect(ctx, bx, meterY + 3, speedToX(band.to) - bx, 24, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#12233f';
    ctx.font = '900 14px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(band.label, (bx + speedToX(band.to)) / 2, meterY + 20);
  }
  const speed = state.aimSpeed;
  const needleX = speedToX(Math.max(ICE.minWeight, Math.min(ICE.maxWeight, speed)));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(needleX, meterY - 9);
  ctx.lineTo(needleX - 8, meterY - 22);
  ctx.lineTo(needleX + 8, meterY - 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(needleX - 2, meterY - 8, 4, 42);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '900 19px "Trebuchet MS", Verdana, sans-serif';
  const verb = state.charging ? 'RELEASE TO DELIVER' : 'HOLD MOUSE / SPACE TO CHARGE';
  ctx.fillText(`${verb} — ${weightBandName(speed)} WEIGHT`, x, meterY + 58);
}

function drawSweepControls(ctx, state) {
  const x = 700;
  const w = 504;
  const mine = state.activeTeam === 0;
  ctx.textAlign = 'left';
  ctx.fillStyle = mine ? '#ffd34d' : TEAMS[1].color;
  ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(mine ? 'SWEEP!  HOLD OR MASH SPACE' : 'FROST IS SWEEPING…', x, 694);
  ctx.fillStyle = 'rgba(10,28,54,0.95)';
  roundedRect(ctx, x, 708, w, 34, 10);
  ctx.fill();
  const power = Math.max(0, Math.min(1, state.sweepPower));
  const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
  gradient.addColorStop(0, '#38bdf8');
  gradient.addColorStop(0.6, '#4ade80');
  gradient.addColorStop(1, '#f59b23');
  ctx.fillStyle = gradient;
  if (power > 0.02) {
    roundedRect(ctx, x + 3, 711, (w - 6) * power, 28, 8);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(
    power > 0.72 ? 'HARD! The line is holding, the stone is stretching.'
      : power > 0.3 ? 'Brushing — less friction, less curl.'
        : 'Sweeping carries the stone farther and straightens it.',
    x, 768,
  );
}

function drawAiThinking(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[1].color;
  ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('THE FROST SKIP IS READING THE ICE…', 700, 700);
  ctx.fillStyle = DIM;
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.aiCall || 'Guard, draw, or take-out?', 700, 730);
  const dots = 1 + Math.floor(state.time * 2.4) % 3;
  ctx.fillStyle = TEAMS[1].pale;
  for (let i = 0; i < dots; i++) {
    ctx.beginPath();
    ctx.arc(712 + i * 26, 758, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTitleOverlay(ctx, state) {
  panel(ctx, 96, 196, 590, 408, 20);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '900 52px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('LANTERN ICE', 132, 262);
  ctx.fillStyle = TEAMS[1].pale;
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Aurora Curling Club · Ember vs Frost', 134, 294);
  ctx.fillStyle = INK;
  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  const lines = [
    'Four ends, eight stones a side, hammer throws last.',
    'Aim the broom, pick a turn, charge the weight —',
    'then sweep your stone home as it curls.',
    '',
    'Draw around guards. Take out their shot stone.',
    'Blank an end to keep the hammer.',
  ];
  lines.forEach((line, index) => ctx.fillText(line, 134, 338 + index * 27));
  ctx.fillStyle = DIM;
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('FROST SKIP STRENGTH  (keys 1 · 2 · 3)', 134, 522);
  const names = ['1 CLUB', '2 SKIP', '3 WORLDS'];
  names.forEach((label, index) => {
    drawButton(ctx, state, `difficulty${index}`, 134 + index * 168, 536, 152, 44, label, {
      active: state.difficulty === index,
      fill: state.difficulty === index ? '#0b6e7d' : 'rgba(30,64,110,0.95)',
      size: 17,
    });
  });
}

function drawEndSummary(ctx, state) {
  panel(ctx, 84, 212, 520, 330, 20);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '900 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`END ${state.end} COMPLETE`, 122, 262);
  ctx.fillStyle = INK;
  ctx.font = '900 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.endHeadline, 122, 312);
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = DIM;
  wrapText(ctx, state.endDetail, 122, 348, 438, 24);
  // Mini score line.
  TEAMS.forEach((team, index) => {
    const y = 396 + index * 52;
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(140, y - 8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(team.name, 162, y);
    ctx.textAlign = 'right';
    ctx.fillText(String(state.totals[index]), 540, y);
    ctx.textAlign = 'left';
    if (state.nextHammerTeam === index) {
      drawHammerIcon(ctx, 330, y - 9, 0.95, '#ffd34d');
      ctx.fillStyle = '#ffd34d';
      ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('HAMMER NEXT', 352, y);
    }
  });
  ctx.fillStyle = DIM;
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Gold-ringed stones are the ones that scored.', 122, 516);
}

function drawMatchEnd(ctx, state) {
  panel(ctx, 340, 216, 600, 330, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = DIM;
  ctx.font = '900 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('FULL TIME AT THE AURORA RINK', 640, 272);
  const winner = TEAMS[state.winner];
  ctx.fillStyle = winner.color;
  ctx.font = '900 56px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${winner.name} WINS`, 640, 336);
  ctx.fillStyle = INK;
  ctx.font = '900 40px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${state.totals[0]} — ${state.totals[1]}`, 640, 396);
  ctx.fillStyle = DIM;
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.winner === 0
    ? 'The lanterns burn amber tonight. Beautifully skipped.'
    : 'Frost takes the club trophy north. Run it back?', 640, 442);
  ctx.fillText('Press R or the button below for a fresh match.', 640, 480);
}

function drawHelpOverlay(ctx, state) {
  panel(ctx, 250, 120, 780, 560, 20);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '900 36px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('HOW TO SKIP A LANTERN ICE END', 292, 176);
  const rows = [
    ['Aim', 'Mouse places the skip\'s broom. ← → nudge it.'],
    ['Turn', 'Q / E choose in-turn or out-turn — the stone curls that way, harder as it slows.'],
    ['Weight', 'Hold mouse or Space to charge, release to deliver. Guard, Draw, Hit, Peel.'],
    ['Sweep', 'Hold or mash Space / mouse while your stone slides: it travels farther and holds its line.'],
    ['Scoring', 'Closest stone to the button scores; one point per stone nearer than their best.'],
    ['Hammer', 'Last stone of the end. Score and you give it up; blank the end and you keep it.'],
    ['Guards', 'Early guards in the free-guard zone cannot be knocked out of play.'],
    ['Hog line', 'A stone that stops short of the far hog line without touching another is pulled.'],
    ['Keys', 'H help · P pause · R restart · M mute · 1/2/3 Frost strength on the title.'],
  ];
  rows.forEach(([label, text], index) => {
    const y = 222 + index * 48;
    ctx.fillStyle = TEAMS[index % 2].color;
    ctx.font = '900 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(label, 292, y);
    ctx.fillStyle = INK;
    ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
    wrapText(ctx, text, 420, y, 560, 21);
  });
  ctx.fillStyle = DIM;
  ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Press H again to return to the ice.', 292, 652);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lineY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, lineY);
      line = word;
      lineY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, lineY);
}

function drawPausedOverlay(ctx) {
  ctx.fillStyle = 'rgba(4,12,28,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 490, 330, 300, 120, 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '900 38px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('PAUSED', 640, 388);
  ctx.fillStyle = DIM;
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Press P to return to the ice', 640, 420);
}
