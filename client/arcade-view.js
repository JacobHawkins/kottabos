import { jumpArc, WIND_MS, windTrackY, RUNNER_X, RUNNER_CUE_MS, runnerObstacleX, runnerCue } from '../shared/arcade.js';
import { drawLaunchRange, drawRocket } from './rocket-view.js';

export const ARCADE_PAD = 20;
const color = c => Number.parseInt(c.replace('#', ''), 16);
const runnerScale = count => count <= 6 ? 1.5 : 1;

export function arcadeHeadline(state, now = state.roundElapsedMs) {
  const left = Math.max(0, Math.ceil((state.stageEndsMs - now) / 1000));
  if (state.gameId === 'rocket') {
    if (state.phase === 'countdown' || state.phase === 'intro') return 'LAUNCH RANGE · START ON LEFT';
    if (state.phase === 'results') return 'FLIGHT DISTANCES';
    return state.gameStage === 'fueling' ? 'FUEL YOUR ROCKET · ' + left + 's' : 'LIFTOFF · ' + left + 's';
  }
  if (state.phase === 'countdown') return state.gameId === 'windup' ? 'GET READY TO WIND!' : 'GET READY · ↑ / W JUMPS · ↓ / S DUCKS';
  return state.gameId === 'windup' ? state.gameStage === 'winding' ? `WIND YOUR TOY · ${left}s` : `OVER THE HILLS! · ${left}s`
    : `${runnerCue(state, now)} · ${left}s`;
}

function drawTrack(g, lane, count, paint, local) {
  // The rails follow the same slope as the wheels.
  const track = x => ARCADE_PAD + windTrackY(x, lane, count);
  const points = [];
  for (let x = 40; x <= 600; x += 5) points.push({ x: ARCADE_PAD + x, y: track(x) + 5 });
  g.lineStyle(14, 0x281d34).strokePoints(points);
  g.lineStyle(10, local ? 0xac6146 : 0x70505a).strokePoints(points);
  g.lineStyle(3, paint, local ? 1 : .55).strokePoints(points);
  for (let i = 0; i < points.length; i += 4) {
    const { x, y } = points[i];
    g.fillStyle(0xffdd99, .6).fillRect(x - 1, y - 4, 2, 2);
    g.fillStyle(0x1a142f, .55).fillRect(x - 1, y + 2, 2, 3);
  }
  for (let x = 40; x <= 600; x += 140) {
    const u = ARCADE_PAD + x, y = track(x);
    g.fillStyle(0x3d233a).fillRect(u - 4, y - 3, 8, 15);
    g.fillStyle(0xecac6a).fillRect(u - 3, y - 1, 6, 3).fillRect(u - 2, y + 2, 4, 6);
    if (x === 600) {
      g.fillStyle(0xffd389).fillRect(u - 1, y - 23, 2, 23);
      g.fillStyle(0xf9e6c4).fillRect(u + 1, y - 23, 16, 8);
      for (let i = 0; i < 4; i++) g.fillStyle(0x1e1834).fillRect(u + 1 + i * 4, y - 23 + i % 2 * 4, 4, 4);
    }
  }
}

function obstacle(g, entity, now, y, scale) {
  const x = ARCADE_PAD + runnerObstacleX(entity, now);
  const alpha = now > entity.due ? .35 : 1;
  const s = scale;
  if (entity.kind === 'hurdle') {
    g.fillStyle(0x52253b, alpha).fillRect(x - 11 * s, y - 12 * s, 22 * s, 12 * s);
    g.fillStyle(0xff8437, alpha).fillRect(x - 9 * s, y - 11 * s, 18 * s, 10 * s);
    g.fillStyle(0xffcd6a, alpha).fillRect(x - 11 * s, y - 12 * s, 22 * s, 3 * s);
    g.fillStyle(0xad402c, alpha).fillRect(x - 6 * s, y - 8 * s, 3 * s, 6 * s).fillRect(x + 3 * s, y - 8 * s, 3 * s, 6 * s);
    // Up/down arrows keep both actions readable without color.
    g.fillStyle(0xfff2be, alpha).fillTriangle(x, y - 30 * s, x - 7 * s, y - 22 * s, x + 7 * s, y - 22 * s)
      .fillRect(x - 2 * s, y - 22 * s, 4 * s, 6 * s);
  } else {
    g.fillStyle(0x412160, alpha).fillRect(x - 15 * s, y - 32 * s, 30 * s, 18 * s);
    g.fillStyle(0x9452ed, alpha).fillRect(x - 13 * s, y - 31 * s, 26 * s, 14 * s);
    g.fillStyle(0xd5b3ff, alpha).fillRect(x - 15 * s, y - 17 * s, 30 * s, 3 * s);
    g.fillStyle(0xfbf1ff, alpha).fillTriangle(x, y - 17 * s, x - 6 * s, y - 24 * s, x + 6 * s, y - 24 * s)
      .fillRect(x - 2 * s, y - 30 * s, 4 * s, 7 * s);
  }
}

function drawSprint(g, state, now, localId) {
  const next = state.entities.filter(e => e.due > now).sort((a, b) => a.due - b.due)[0];
  const scale = runnerScale(state.laneCount);
  const pad = ARCADE_PAD, width = state.columns * state.cellSize, contact = pad + RUNNER_X;
  for (const p of Object.values(state.players)) {
    if (!p.participating || !p.alive) continue;
    const y = pad + p.lane, paint = color(p.color), local = p.id === localId;
    g.fillStyle(0x151934, .72).fillRect(pad, y - 32 * scale, width, 32 * scale);
    g.fillStyle(paint, local ? .21 : .055).fillRect(pad, y - 32 * scale, width, 32 * scale);
    g.fillStyle(0x452940).fillRect(pad, y, width, 5);
    g.fillStyle(local ? 0xffdf96 : 0xb27e67).fillRect(pad, y, width, 2);
    for (let i = 0; i < 16; i++) {
      const x = pad + (i * 40 + 40 - now / 8 % 40);
      g.fillStyle(0x1b1834).fillRect(x - 2, y, 2, 5);
    }
    if (next) {
      const cueWidth = RUNNER_CUE_MS / next.power * 510;
      const ready = next.due - now <= RUNNER_CUE_MS;
      const cueColor = next.kind === 'hurdle' ? 0xffa145 : 0xbb84ff;
      g.fillStyle(cueColor, ready ? .42 : .15).fillRect(contact, y - 30 * scale, cueWidth, 30 * scale);
      g.lineStyle(ready ? 4 : 2, cueColor).lineBetween(contact + cueWidth, y - 30 * scale, contact + cueWidth, y);
    }
    // The contact line passes precisely through the runner's feet.
    g.lineStyle(2, 0xffffff, .8).lineBetween(contact, y - 33 * scale, contact, y + 4);
    for (const e of state.entities) obstacle(g, e, now, y, scale);
  }
}

export function drawArcade(g, state, now, localId) {
  const pad = ARCADE_PAD, width = state.columns * state.cellSize, height = state.rows * state.cellSize;
  if (state.gameId === 'rocket') drawLaunchRange(g, state, now, localId, pad);
  else {
    g.fillStyle(0x101632, .49).fillRect(0, 0, width + 2 * pad, height + 2 * pad);
    if (state.gameId === 'windup') {
      for (const p of Object.values(state.players)) {
        if (p.participating) drawTrack(g, p.lane, state.laneCount, color(p.color), p.id === localId);
      }
    } else drawSprint(g, state, now, localId);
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

function chariot(g, x, y, p, count, paint) {
  const trackX = x - ARCADE_PAD;
  const slope = (windTrackY(trackX + 1, p.lane, count) - windTrackY(trackX - 1, p.lane, count)) / 2;
  // Bronze wind-up key turns with each accepted press.
  const back = y - slope * 16;
  g.lineStyle(3, 0xffdc89).lineBetween(x - 14, back - 6, x - 19, back - 22);
  g.strokeEllipse(x - 19, back - 22, p.charge % 2 ? 12 : 5, 6);
  g.lineStyle(10, 0x3d2136).lineBetween(x - 17, back - 8, x + 17, y + slope * 17 - 8);
  g.lineStyle(6, paint).lineBetween(x - 17, back - 8, x + 17, y + slope * 17 - 8);
  for (const offset of [-10, 10]) {
    const ax = x + offset, ay = y - 4 + slope * offset;
    g.fillStyle(0x24152b).fillCircle(ax, ay, 7);
    g.lineStyle(2, 0xe7a250).strokeCircle(ax, ay, 5);
    g.fillStyle(0xffffc4).fillCircle(ax, ay, 2);
  }
}

function drawDriver(character, g, p, state, local, position, now) {
  const rocket = state.gameId === 'rocket', count = state.laneCount;
  const x = ARCADE_PAD + position.x;
  const y = ARCADE_PAD + (rocket ? position.y - 9 : windTrackY(position.x, p.lane, count));
  const scale = rocket ? .44 : Math.min(.8, 5.6 / count);
  const feet = y + (rocket ? 8 : -8);
  const paint = color(p.color);
  if (rocket) drawRocket(g, p, state, x, y, paint, now);
  else chariot(g, x, y, p, count, paint);
  character.container.setPosition(x, feet).setDepth(10 + y).setScale(scale);
  character.ring.setVisible(false);
  character.base.setVisible(false);
  character.badge.setVisible(false);
  const charging = state.gameStage === 'winding' || state.gameStage === 'fueling';
  const metric = charging ? p.charge + (rocket ? ' fuel' : ' winds') : p.distance + (rocket ? ' m' : ' cm');
  // Adjacent hills can bring the cars close. Put each readout beside its driver
  // and keep it on the lane's center line through the whole race.
  const label = character.label.setVisible(true).setFontSize(Math.round((count > 8 ? 15 : 18) / scale));
  label.setText((local ? 'YOU' : character.number) + ' · ' + metric);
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
    character.badge.setVisible(false);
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
  const lift = jumpArc(p.jumpedAtMs, now) * 25 * scale;
  const size = (p.duckUntilMs > now ? .34 : .68) * scale;
  character.container.setY(y - lift).setScale(size);
  character.label.setFontSize(Math.round(15 / size)).setText('YOU · ' + p.hits + '/3').setPosition(-69 / size, (lift - 16) / size);
  if (p.stunnedUntilMs > now) g.lineStyle(3, 0xfff099).strokeCircle(x, y - 20, 17);
  if (p.dingAtMs >= 0 && now - p.dingAtMs >= 0 && now - p.dingAtMs < 300) {
    g.lineStyle(3, 0xff775e, 1 - (now - p.dingAtMs) / 300).strokeCircle(x, y - 12, 21);
  }
}
