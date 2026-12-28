import { jumpArc, WIND_MS, windTrackY, RUNNER_X, RUNNER_CUE_MS, runnerObstacleX, runnerCue } from '../shared/arcade.js';
import { drawLaunchRange, drawRocket } from './rocket-view.js';
import { pose } from './crew.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { ridge, canopy, CREAM, GOLD, INK } from './landscape.js';

export const ARCADE_PAD = 20;
const color = c => Number.parseInt(c.replace('#', ''), 16);
const runnerScale = count => Math.min(1.5, 448 / count / 46);

export function arcadeHeadline(state, now, me, touch, gamepad) {
  const left = Math.max(0, Math.ceil((state.stageEndsMs - now) / 1000));
  if (state.gameId === 'rocket') {
    if (state.phase === 'countdown' || state.phase === 'intro') return gamepad ? 'LAUNCH RANGE · START WITH A' : 'LAUNCH RANGE · START ON LEFT';
    if (state.phase === 'results') return 'FLIGHT DISTANCES';
    return state.gameStage === 'fueling' ? 'FUEL YOUR ROCKET · ' + left + 's' : 'LIFTOFF · ' + left + 's';
  }
  if (state.phase === 'countdown') return state.gameId === 'windup' ? 'GET READY TO WIND!'
    : gamepad ? 'GET READY · A JUMPS · B DUCKS'
    : touch ? 'GET READY · TAP JUMP OR DUCK' : 'GET READY · ↑ / W JUMPS · ↓ / S DUCKS';
  return state.gameId === 'windup' ? state.gameStage === 'winding' ? `WIND YOUR TOY · ${left}s` : `OVER THE HILLS! · ${left}s`
    : `${runnerCue(state, now, me, touch, gamepad)} · ${left}s`;
}

function drawTrack({ box }, lane, count, paint, local) {
  // Rails and riders use the same shared hill curve. Bake the supports,
  // sleepers, lane colors and finish flags once per lineup.
  const track = x => Math.round((ARCADE_PAD + windTrackY(x * 2, lane, count)) / 2);
  for (let x = 20; x <= 300; x++) {
    const u = ARCADE_PAD / 2 + x, y = track(x);
    if (x % 35 === 0) {
      box(INK, u - 3, y + 2, 7, 11);
      box('#ad5c43', u - 2, y + 2, 5, 10);
      box('#ffac65', u - 2, y + 2, 2, 10);
    }
    box(INK, u, y, 1, 7);
    box('#b36142', u, y + 1, 1, 4);
    box('#7f4041', u, y + 4, 1, 2);
    if (x % 5 === 0) box(INK, u, y + 3, 1, 3);
    if (x % 5 === 1) box(GOLD, u, y + 3);
    box(paint, u, y + 1, 1, 2);
    if (local) box(CREAM, u, y);
  }
  const y = track(300);
  box(INK, 308, y - 14, 3, 16);
  box(GOLD, 309, y - 13, 1, 14);
  for (let x = 0; x < 6; x++) {
    for (let row = 0; row < 4; row++) box((x + row) % 2 ? CREAM : INK, 310 + x * 2, y - 13 + row * 2, 2, 2);
  }
}

function raceway(p, width, height, rally, players, count, localId) {
  const { box, oval } = p, random = scatter(318);
  box(rally ? '#467eaf' : '#2f2056', 0, 0, width, height);
  box(rally ? '#50b4c6' : '#713868', 0, 49, width, 64);
  box(rally ? '#8bddd0' : '#c55b69', 0, 95, width, 80);
  oval(rally ? '#b3e6be' : '#d47167', 234, 65, 26);
  oval(CREAM, 234, 65, 21);
  if (!rally) {
    oval('#713868', 244, 60, 19);
    for (let i = 0; i < 70; i++) box('#f1aaa2', random(width), random(94));
  }
  for (let i = 0; i < 14; i++) {
    const x = random(width), y = 30 + random(78);
    const light = rally ? '#c1f4d8' : '#dc7374';
    box(light, x - 8, y, 25, 3);
    box(light, x, y - 2, 12, 3);
    box(light, x - 4, y + 5, 25);
  }
  ridge(p, width, 150, 70, rally ? ['#3d8595', '#549d9a', '#95c3a6'] : ['#643365', '#90476a', '#ce6462'], 12);
  ridge(p, width, 179, 62, rally ? ['#1b6667', '#27877a', '#6fa56c'] : ['#412656', '#623365', '#984769'], 371);
  if (rally) {
    for (const x of [46, 146, 270]) {
      const y = 100 + random(43);
      box('#29617c', x - 6, y, 13, 80);
      box('#6f9a97', x - 4, y, 7, 80);
      box('#345470', x - 8, y, 17, 5);
      box('#f8c078', x - 1, y + 9, 3, 5);
      for (let i = 0; i < 9; i++) box(i < 3 ? '#f77b54' : '#cf524f', x - i, y - 9 + i, i * 2 + 1);
    }
    box('#42755a', 0, 178, width, height - 178);
    for (let y = 176; y < height + 24; y += 24) {
      for (let x = 0; x < width + 24; x += 28) canopy(p, x + random(8), y + random(8), random(10000));
    }
    box('#112b4433', 0, 16, width, height);
    for (let x = 45; x < 310; x += 70) {
      const y = (ARCADE_PAD + windTrackY(x * 2 - ARCADE_PAD, 40 + 224 / count, count)) / 2 + 4;
      box('#33264077', x - 2, y, 6, height);
      box('#ae635277', x - 1, y, 2, height);
    }
    for (const player of players) drawTrack(p, player.lane, count, player.color, player.id === localId);
  } else {
    // A stepped canyon with old brick buttresses behind the moving lanes.
    box('#362046', 0, 170, width, height - 170);
    for (let x = 0; x < width; x += 20) {
      const y = 126 + random(42);
      for (let v = y; v < height; v += 10) {
        box('#522952', x, v, 19, 9);
        box('#3e234a', x + 4, v + 1, 12, 8);
        box('#814063', x, v, 3, 8);
        if (v === y) box('#c16a66', x, v, 19);
      }
    }
    for (let x = 8; x < width; x += 42) {
      const y = 140 + random(24);
      box('#482148', x - 1, y, 21, height);
      box('#b35466', x - 1, y - 4, 21, 4);
      for (let u = 0; u < 3; u++) box('#9c5464', x - 1 + u * 8, y - 8, 5, 4);
      for (let v = y + 6; v < height; v += 31) {
        oval('#2c2348', x + 9, v + 5, 4);
        box('#2c2348', x + 5, v + 5, 9, 9);
        if (random(3)) box('#d97754', x + 8, v + 6, 3, 6);
      }
    }
    box('#17163444', 0, 16, width, height);
  }
}

function scenery(g, state, localId) {
  const racers = Object.values(state.players).filter(p => p.participating);
  const rally = state.gameId === 'windup';
  const key = rally ? 'rally-' + localId + racers.map(p => p.color + p.lane).join() : 'sprint';
  fieldSurface(g.scene, key, (p, width, height) => raceway(p, width, height, rally, racers, state.laneCount, localId));
  // A flock crosses well behind the racers.
  const beat = sceneryFrame(state.roundElapsedMs);
  for (let i = 0; i < 5; i++) {
    const x = (beat * 2 + 170 + 29 * i) % 678, y = 80 - 6 * Math.abs(2 - i);
    g.fillStyle(rally ? 0x274169 : 0x251d48, .7).fillRect(x - 2, y, 4, 2);
    for (const dx of [-1, 1]) g.fillRect(x - 2 + 4 * dx, y - 2 + 2 * ((i + beat) % 2), 4, 2);
  }
}

function obstacle(g, entity, now, y, s) {
  const x = ARCADE_PAD + runnerObstacleX(entity, now);
  const alpha = now > entity.due ? .35 : 1;
  const block = (paint, u, v, width, height) => {
    g.fillStyle(paint, alpha).fillRect(Math.round(x + u * s), Math.round(y + v * s), width * s, height * s);
  };
  const up = entity.kind === 'hurdle';
  if (up) {
    block(0x41213e, -12, -13, 24, 13);
    block(0xf67432, -10, -10, 20, 8);
    block(0xffce64, -12, -13, 24, 3);
    for (const i of [-7, 4]) {
      block(0xb3412e, i, -10, 4, 8);
      block(0xffcd64, i, -9, 2, 2);
    }
  } else {
    block(0x442367, -15, -32, 30, 18);
    block(0x9155ec, -13, -31, 26, 14);
    block(0xd8aaff, -15, -17, 30, 3);
    for (const i of [-11, 9]) block(0x6931b0, i, -31, 3, 14);
  }
  // Direction remains legible without relying on the two hazard colors.
  block(0xfff7d7, -2, up ? -24 : -30, 4, 8);
  for (let i = 0; i < 4; i++) block(0xfff7d7, -2 * i - 1, up ? -31 + i * 2 : -19 - i * 2, 4 * i + 2, 2);
}

function drawSprint(g, state, now, localId) {
  const scale = runnerScale(state.laneCount);
  const pad = ARCADE_PAD, width = state.columns * state.cellSize, contact = pad + RUNNER_X;
  for (const p of Object.values(state.players)) {
    if (!p.participating || !p.alive) continue;
    const hazards = state.entities.filter(e => e.owner === p.id);
    const next = hazards.find(e => e.due > now);
    const scroll = sceneryFrame(now * p.runSpeed, 16) * 2 % 40;
    const y = pad + p.lane, paint = color(p.color), local = p.id === localId;
    g.fillStyle(0x151934, .72).fillRect(pad, y - 32 * scale, width, 32 * scale);
    g.fillStyle(paint, local ? .21 : .055).fillRect(pad, y - 32 * scale, width, 32 * scale);
    g.fillStyle(0x452940).fillRect(pad, y, width, 6);
    g.fillStyle(local ? 0xffdf96 : 0xb27e67).fillRect(pad, y, width, 2);
    g.fillStyle(0x985358).fillRect(pad, y + 2, width, 2);
    for (let i = 0; i < 16; i++) {
      const x = pad + (i * 40 + 40 - scroll);
      g.fillStyle(0x1b1834).fillRect(x - 2, y, 2, 5);
      if (p.runSpeed > 1) {
        g.lineStyle(2, 0xffcf50, p.immuneUntilMs > now ? 1 : .65);
        for (const dy of [-1, 1]) g.lineBetween(x, y - 9 * scale, x - 5, y + (-9 + dy * 4) * scale);
      }
    }
    if (next) {
      const cueWidth = Math.min(width, runnerObstacleX(next, next.due - RUNNER_CUE_MS)) - RUNNER_X;
      const ready = next.due - now <= RUNNER_CUE_MS;
      const cueColor = next.kind === 'hurdle' ? 0xffa145 : 0xbb84ff;
      g.fillStyle(cueColor, ready ? .42 : .15).fillRect(contact, y - 30 * scale, cueWidth, 30 * scale);
      g.lineStyle(ready ? 4 : 2, cueColor).lineBetween(contact + cueWidth, y - 30 * scale, contact + cueWidth, y);
    }
    // The contact line passes precisely through the runner's feet.
    g.lineStyle(2, 0xffffff, .8).lineBetween(contact, y - 33 * scale, contact, y + 4);
    for (const e of hazards) obstacle(g, e, now, y, scale);
  }
}

export function drawArcade(g, state, now, localId) {
  const pad = ARCADE_PAD, width = state.columns * state.cellSize, height = state.rows * state.cellSize;
  if (state.gameId === 'rocket') drawLaunchRange(g, state, now, localId, pad);
  else {
    scenery(g, state, localId);
    if (state.gameId === 'runner') drawSprint(g, state, now, localId);
  }
  g.fillStyle(0x12142b, .91).fillRect(0, 0, width + 2 * pad, 32);
  g.fillStyle(0xd49153).fillRect(0, 31, width + 2 * pad, 1);
  for (const x of [pad, pad + width]) {
    g.fillStyle(0xf9d28c).fillTriangle(x - 8, 16, x + 8, 16, x, 8).fillTriangle(x - 8, 16, x + 8, 16, x, 24);
  }
  if (state.gameStage === 'winding' || state.gameStage === 'fueling') {
    const progress = Math.max(0, Math.min(1, now / WIND_MS));
    const y = pad + height - 6;
    g.fillStyle(0x21172a).fillRect(pad, y, width, 10);
    g.lineStyle(1, 0xf6c082).strokeRect(pad, y, width, 10);
    g.fillStyle(0xf5ba70).fillRect(pad + 3, y + 3, (width - 6) * progress, 4);
  }
}

function chariot(g, x, y, p, count, paint, now) {
  const track = dx => ARCADE_PAD + windTrackY(x - ARCADE_PAD + dx, p.lane, count);
  const ink = 0x212041;
  // The spring winds on each accepted input and spins down during the race.
  const spin = (p.charge + Math.floor(p.distance / 8)) % 2;
  const back = track(-15);
  g.fillStyle(ink).fillRect(x - 18, back - 20, 6, 15);
  g.fillStyle(0xffbc4d).fillRect(x - 16, back - 20, 2, 15);
  g.fillStyle(ink).fillRect(x - 23 + spin * 4, back - 26, 16 - spin * 8, 8);
  g.fillStyle(0xffd767).fillRect(x - 22 + spin * 4, back - 25, 14 - spin * 8, 6);
  if (!spin) g.fillStyle(ink).fillRect(x - 20, back - 23, 4, 2).fillRect(x - 14, back - 23, 4, 2);
  for (let dx = -18; dx < 19; dx += 2) {
    const dy = Math.round(track(dx)) - (Math.abs(dx) > 14 ? 14 : 12);
    g.fillStyle(ink).fillRect(x + dx, dy, 2, 11);
    g.fillStyle(paint).fillRect(x + dx, dy + 2, 2, 7);
    g.fillStyle(0xffedab).fillRect(x + dx, dy + 2, 2, 2);
  }
  for (const dx of [-11, 11]) {
    const ax = x + dx, ay = Math.round(track(dx)) - 4;
    g.fillStyle(ink).fillRect(ax - 5, ay - 7, 10, 14).fillRect(ax - 7, ay - 5, 14, 10);
    g.fillStyle(0xea9543).fillRect(ax - 4, ay - 5, 8, 10).fillRect(ax - 5, ay - 4, 10, 8);
    g.fillStyle(0xffefaa).fillRect(ax - 2, ay - 2, 4, 4);
    g.fillStyle(ink).fillRect(ax - (spin ? 1 : 4), ay - (spin ? 4 : 1), spin ? 2 : 8, spin ? 8 : 2);
  }
  if (now - p.actionAtMs < 130 || p.distance > 0 && sceneryFrame(now, 90) % 3) {
    g.fillStyle(0xffd662).fillRect(x - 26, back - 10, 4, 4).fillRect(x - 30, back - 4, 2, 2);
  }
}

function drawDriver(character, g, p, state, local, position, now) {
  const rocket = state.gameId === 'rocket', count = state.laneCount;
  const x = ARCADE_PAD + position.x;
  const y = ARCADE_PAD + (rocket ? position.y - 9 : windTrackY(position.x, p.lane, count));
  const scale = rocket ? .44 : Math.min(.8, 5.6 / count);
  const feet = y + (rocket ? 8 : -8);
  const winner = state.phase === 'results' && state.winnerIds.includes(p.id);
  pose(character, winner ? 'cheer' : now - p.actionAtMs < 175 ? 'push' : 'idle', now, 'right');
  if (rocket) drawRocket(g, p, state, x, y, now);
  else chariot(g, x, y, p, count, color(p.color), now);
  character.container.setPosition(x, feet).setDepth(10 + y).setScale(scale);
  character.ring.setVisible(false);
  character.base.setVisible(false);
  const charging = state.gameStage === 'winding' || state.gameStage === 'fueling';
  const metric = charging ? p.charge + (rocket ? ' fuel' : ' winds') : p.distance + (rocket ? ' m' : ' cm');
  // Adjacent hills can bring the cars close. Put each readout beside its driver
  // and keep it on the lane's center line through the whole race.
  const label = character.label.setVisible(true).setFontSize(Math.round((count > 8 ? 15 : 18) / scale));
  label.setText(local ? 'YOU · ' + metric : metric);
  const offset = (x < 340 ? 1 : -1) * (label.width / 2 + (rocket && x >= 340 ? 52 : 34) / scale);
  label.setPosition(offset, (ARCADE_PAD + p.lane - 12 - feet) / scale);
}

export function drawArcadePlayer(character, g, p, state, local, position, now = state.roundElapsedMs) {
  character.container.setVisible(p.participating);
  if (!p.participating) return;
  character.container.setRotation(0).setAlpha(p.connected ? 1 : .5);
  if (state.gameId !== 'runner') return drawDriver(character, g, p, state, local, position, now);
  const x = ARCADE_PAD + position.x, y = ARCADE_PAD + position.y, paint = color(p.color);
  const scale = runnerScale(state.laneCount);
  character.container.setPosition(x, y).setDepth(10 + y);
  character.ring.setVisible(p.alive && local);
  character.label.setVisible(local);
  if (!p.alive) {
    character.sprite.setVisible(false);
    character.base.setVisible(false);
    character.container.setScale(1);
    if (local) g.lineStyle(6, 0x18182f, .9).strokeCircle(x, y, 28);
    g.lineStyle(local ? 3 : 2, paint, local ? 1 : .55).strokeCircle(x, y, 28);
    for (const side of [-1, 1]) {
      g.lineBetween(x + side * 18, y, x + side * 36, y).lineBetween(x, y + side * 18, x, y + side * 36);
    }
    if (now - p.actionAtMs < 250) g.fillStyle(paint, .2).fillCircle(x, y, 28);
    const label = character.label.setFontSize(14).setText('YOU');
    // Keep the label behind the contact line when aiming at a runner.
    label.setPosition((x < 90 ? 1 : -1) * (42 + label.width / 2), Math.max(0, 46 - y));
    return;
  }
  // Confine a full jump to its own lane, even with twelve runners. Keep
  // the shadow, label and hit count at the contact point throughout.
  const laneRoom = 448 / state.laneCount - 6;
  const runnerSize = Math.min(.7 * scale, laneRoom / 64);
  const lift = jumpArc(p.jumpedAtMs, now) * Math.min(25 * scale, laneRoom - runnerSize * 43);
  const hit = p.dingAtMs >= 0 && now >= p.dingAtMs && now - p.dingAtMs < 300;
  const duck = p.duckUntilMs > now;
  const action = hit ? 'hit' : lift ? 'jump' : duck ? 'duck' : 'run';
  const winner = state.phase === 'results' && state.winnerIds.includes(p.id);
  pose(character, winner ? 'cheer' : state.phase === 'playing' ? action : 'idle', now, 'right');
  const size = duck ? runnerSize * .8 : runnerSize;
  character.container.setScale(size);
  character.sprite.setY(-lift / size);
  const label = (local ? 'YOU ' : '') + p.hits + '/3' + (p.runSpeed > 1 ? ' ' + p.runSpeed + '×' : '');
  const fontSize = local && p.runSpeed > 1 ? 13 : 15;
  character.label.setVisible(true).setFontSize(Math.round(fontSize / size)).setText(label).setPosition(-69 / size, -16 / size);
  if (p.immuneUntilMs > now) g.lineStyle(3, 0xfff099).strokeEllipse(x, y, 40 * scale, 13 * scale);
  if (hit) {
    g.lineStyle(3, 0xff775e, 1 - (now - p.dingAtMs) / 300).strokeCircle(x, y - 12, 21);
  }
}
