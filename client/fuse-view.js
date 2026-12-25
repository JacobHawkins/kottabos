import { arenaFor } from '../shared/arena.js';
import { FUSE_MS, GUST_COOLDOWN_MS, GUST_RADIUS, GUST_TRAIL_MS, gustAngle } from '../shared/fuse.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const LANTERN = [
  '...#####...', '..#yyyyy#..', '.#rrrroor#.', '#royoorrrd#', '#roywoyrrd#',
  '#roywoyrrd#', '#ddddddddd#', '#roywoyrrd#', '#roywoyrrd#', '#royoorrrd#',
  '.#rrroord#.', '..#yyyyy#..', '...#####...',
];
const LACQUER = { '#': INK, y: GOLD, w: CREAM, o: '#ff853d', r: '#eb393d', d: '#8b2540' };

// An eight-petalled firework inlaid in the paving stones.
function sunburst({ oval, box }, cx, cy) {
  for (const [radius, color] of [[64, '#12384a'], [63, '#877354'], [62, '#22475a'], [60, '#7c7455'],
    [59, '#194557'], [49, '#436164'], [48, '#1d4150'], [45, '#865b4f'], [44, '#194354']]) {
    oval(color, cx, cy, radius);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, x = Math.cos(a), y = Math.sin(a);
    const tip = i % 2 ? 31 : 41;
    for (let r = 9; r <= tip; r++) {
      const spread = Math.round(Math.sin((r - 9) * Math.PI / (tip - 9)) * (i % 2 ? 2 : 5));
      for (const side of [-1, 1]) {
        box(side === 1 ? '#98734f' : '#6c6757', cx + r * x + side * spread * y, cy + r * y - side * spread * x, 2, 2);
      }
    }
    oval(i % 2 ? '#7e6356' : '#ae8553', cx + 54 * x, cy + 54 * y, i % 2 ? 1 : 2);
  }
  oval('#215168', cx, cy, 13);
  oval('#956552', cx, cy, 10);
  oval('#654555', cx, cy, 8);
  oval('#ce884e', cx, cy, 4);
}

function plaza(p, width, height, pad) {
  const { oval, box, stamp } = p, random = scatter(374);
  // Rows of curved roof tiles and a double rail around the plaza.
  box('#171332', 0, 0, width, height);
  for (let y = -4; y < height; y += 8) {
    for (let x = -3; x < width; x += 8) {
      box('#313258', x, y, 7, 7);
      box('#404978', x + 1, y, 3, 7);
      box('#736289', x + 1, y + 1, 2, 6);
      box('#57628b', x, y + 6, 6);
    }
  }
  for (const [offset, color] of [[-8, INK], [-7, '#ae3b41'], [-6, GOLD], [-5, '#9d3744'],
    [-3, '#60294a'], [-2, '#e38049'], [-1, INK], [0, '#143747']]) {
    const d = pad + offset;
    box(color, d, d, width - d * 2, height - d * 2);
  }
  for (let y = pad; y < height - pad; y += 16) {
    for (let x = pad; x < width - pad; x += 16) {
      box(['#215465', '#235666', '#225364', '#22566a'][random(4)], x, y, 15, 15);
      box('#346878', x, y, 15);
      box('#2b6070', x, y, 1, 14);
      box('#406c75', x + 3 + random(7), y + 2 + random(11), random(3) + 1);
    }
  }
  sunburst(p, width / 2, height / 2);
  // Mirrored brass corner keys and brass studs set into the rail.
  for (const sx of [1, -1]) {
    for (const sy of [1, -1]) {
      const u = x => sx > 0 ? x : width - x - 1, v = y => sy > 0 ? y : height - y - 1;
      const gold = (x, y, w, h) => box('#ad8750', u(pad + x + (sx < 0 ? w - 1 : 0)), v(pad + y + (sy < 0 ? h - 1 : 0)), w, h);
      for (const [x, y, len] of [[4, 4, 43], [10, 10, 19], [18, 18, 11], [4, 29, 15]]) {
        gold(x, y, len, 2);
        gold(y, x, 2, len);
      }
      oval(INK, u(pad - 4), v(pad - 4), 4);
      oval(GOLD, u(pad - 4), v(pad - 4), 3);
      oval('#c44243', u(pad - 4), v(pad - 4), 2);
      for (let i = 1; i < 5; i++) oval(CREAM, u(pad - 4), v(pad + i * 18), 1);
    }
  }
  // Small scraps of paper on the floor stay fixed across refreshes.
  for (let i = 0; i < 86; i++) {
    const x = pad + random(width - pad * 2), y = pad + random(height - pad * 2);
    if (Math.hypot(x - width / 2, y - height / 2) < 65) continue;
    box('#1c374b', x + 1, y + 1, 2, 2);
    box(i % 4 ? '#ac4855' : '#ce9a51', x, y, 2, 2);
  }
  const lights = [];
  for (let x = 0; x < width; x++) {
    const rise = Math.sin(x * Math.PI / 56) ** 2;
    box(INK, x, 1 + 6 * rise, 1, 2);
    box('#cd804d', x, 1 + 6 * rise);
    if (x % 28 === 14) lights.push([x, 11]);
  }
  for (const x of [8, width - 9]) {
    for (let y = 39; y < height - 20; y += 38) lights.push([x, y]);
  }
  const restore = p.copy();
  let last;
  return beat => {
    if (beat === last) return;
    last = beat;
    restore();
    for (const [x, y] of lights) {
      const sway = Math.round(Math.sin((beat + x + y) / 3));
      oval('#ff7b4122', x, y, 15 + sway);
      oval('#ff8d4633', x, y, 9);
      stamp(LANTERN, LACQUER, x - 5, y - 6);
      box(GOLD, x, y + 7, 1, 3);
      box('#ff4351', x - 1 + sway, y + 9, 3, 4);
      box('#ffad56', x + sway, y + 9, 1, 3);
    }
    for (let i = 0; i < 30; i++) {
      const age = (beat + i * 11) % 26;
      const x = (i * 61 + age) % width, y = height - 12 - age * 2 - i % 5;
      box(age < 4 ? CREAM : age < 15 ? GOLD : '#ce5555', x, y, 1, 2);
    }
  };
}

function spark(g, x, y, r) {
  g.fillStyle(0xff6725, .35).fillCircle(x, y, r * 1.5);
  g.fillStyle(0xffcf40).fillRect(x - r, y - 2, r * 2, 4).fillRect(x - 2, y - r, 4, r * 2);
  g.fillStyle(0xfffee1).fillRect(x - 3, y - 3, 6, 6);
}

function gust(g, pad, x, y, angle, now, age) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const aiming = age === null;
  const blowing = !aiming && age >= 0;
  const strength = blowing ? Math.max(0, 1 - age / GUST_TRAIL_MS) : 1;
  const color = aiming ? 0xfceb89 : 0x95fff6;
  const u = (a, b) => pad + x + dx * a - dy * b;
  const v = (a, b) => pad + y + dy * a + dx * b;
  const beam = (a, b, c, d) => g.lineBetween(u(a, b), v(a, b), u(c, d), v(c, d));
  const extent = Math.hypot(g.scene.scale.width, g.scene.scale.height);
  g.lineStyle(GUST_RADIUS * 2, color, strength * (blowing ? .55 : .18));
  beam(-extent, 0, extent, 0);
  g.lineStyle(3, color, strength);
  for (const offset of [-GUST_RADIUS, GUST_RADIUS]) beam(-extent, offset, extent, offset);
  const shift = sceneryFrame(now, blowing ? 20 : 65) * (blowing ? 10 : 4) % 42;
  for (let d = -extent + shift; d < extent; d += 42) {
    for (const [width, ink] of [[10, 0x122344], [5, color]]) {
      g.lineStyle(width, ink, strength);
      for (const sign of [-1, 1]) beam(d - 10, 12 * sign, d + 3, 0);
    }
    if (blowing) {
      g.lineStyle(4, 0xffffff, strength);
      beam(d - 25, 24, d + 4, 24);
      beam(d - 8, -30, d + 19, -30);
    }
  }
}

const drags = new WeakMap();
const cursors = new WeakMap();

export function drawFuse(g, state, pad, now, playerId) {
  const paint = fieldSurface(g.scene, 'spark-plaza', (p, w, h) => plaza(p, w, h, pad / 2));
  paint(sceneryFrame(now, 105));
  const { width, height } = g.scene.scale;
  // The wick burns through one brass notch per second, regardless of tags.
  const length = width - 2 * pad;
  const remaining = Math.max(0, Math.min(1, (state.stageEndsMs - now) / FUSE_MS));
  const y = height - 16, tip = pad + remaining * length;
  g.fillStyle(0x251732).fillRect(pad - 6, y - 8, length + 12, 16);
  g.fillStyle(0x875259).fillRect(pad, y - 3, length, 6);
  g.fillStyle(remaining < 1 / 3 ? 0xff524c : 0xffb536).fillRect(pad, y - 4, tip - pad, 8);
  for (let i = 0; i <= 6; i++) g.fillStyle(0xffe698).fillRect(pad + length * i / 6 - 2, y - 6, 4, 12);
  spark(g, tip, y, 8 + sceneryFrame(now, 85) % 4);
  for (const e of state.entities) {
    const age = now - e.due;
    if (e.kind === 'gust') gust(g, pad, e.x, e.y, e.power, now, age);
    if (e.kind !== 'pop' || age < 0) continue;
    const t = Math.min(1, age / GUST_TRAIL_MS);
    for (let i = 0; i < 18; i++) {
      const a = i * Math.PI / 9, r = Math.sqrt(t) * (i % 2 ? 86 : 57);
      const x = pad + e.x + Math.cos(a) * r, y = pad + e.y + Math.sin(a) * r + t * t * 45 - 23;
      g.fillStyle([0xffd453, 0xff4660, 0xfff9bf][i % 3], 1 - t).fillRect(x, y, 7, 7);
    }
  }
  const canvas = g.scene.game.canvas;
  const drag = drags.get(canvas);
  if (drag && (drag.round !== state.round || drag.id !== playerId || !drag.ready())) drag.cancel();
  else if (drag) {
    const angle = gustAngle(drag);
    if (angle !== null) gust(g, pad, drag.fromX, drag.fromY, angle, now, null);
    g.lineStyle(3, 0xffefac).strokeCircle(pad + drag.fromX, pad + drag.fromY, 11);
  }
  const cursor = cursors.get(canvas);
  if (cursor && cursor.round === state.round && cursor.id === playerId) {
    const x = pad + cursor.x, y = pad + cursor.y;
    for (const [weight, color] of [[6, 0x211931], [3, 0xffefac]]) {
      g.lineStyle(weight, color).strokeCircle(x, y, 16);
      g.lineBetween(x - 8, y, x + 8, y).lineBetween(x, y - 8, x, y + 8);
    }
  }
}

export function markFusePlayer(g, p, state, x, y, size, now, local) {
  // Leave room for the YOU label when the renderer tucks it below the feet.
  const unit = Math.max(2, size * 1.6);
  const top = y + (local && y < 75 * size ? 39 : 12) * size;
  for (let i = 0; i < p.hearts; i++) {
    const left = x + (i - (p.hearts - 1) / 2) * 10 * unit - 3.5 * unit;
    const rect = (u, v, w, h) => g.fillRect(left + u * unit, top + v * unit, w * unit, h * unit);
    g.fillStyle(0x29142f);
    rect(-1, -1, 9, 6);
    rect(1, 5, 5, 2);
    g.fillStyle(0xff4760);
    rect(0, 1, 7, 2);
    rect(1, 0, 2, 1);
    rect(4, 0, 2, 1);
    for (let d = 1; d <= 3; d++) rect(d, d + 2, 7 - 2 * d, 1);
    g.fillStyle(0xffefb8);
    rect(1, 1, 1, 1);
  }
  if (p.immuneUntilMs > now) g.lineStyle(3, 0x95fff6).strokeEllipse(x, y, 50 * size, 23 * size);
  if (state.carrierId !== p.id) return;
  const beat = sceneryFrame(now, state.stageEndsMs - now < 1600 ? 90 : 160);
  g.lineStyle(6, 0xad223f).strokeEllipse(x, y, 52 * size, 22 * size);
  g.lineStyle(3, beat % 2 ? 0xffac32 : 0xfffbae).strokeEllipse(x, y, 52 * size, 22 * size);
  const side = x > g.scene.scale.width - 45 * size ? -1 : 1;
  const z = 1.3 * unit;
  const u = Math.round(x + side * 24 * size), v = Math.max(10 * z + 12, Math.round(y - (23 + beat % 2) * size));
  g.fillStyle(0x36132c).fillRect(u - 5 * z, v - 7 * z, 10 * z, 14 * z);
  g.fillStyle(0xea2442).fillRect(u - 4 * z, v - 6 * z, 8 * z, 12 * z);
  g.fillStyle(0xff8059).fillRect(u - 3 * z, v - 6 * z, 2 * z, 12 * z);
  for (const off of [-6, 4]) g.fillStyle(0xffce3c).fillRect(u - 4 * z, v + off * z, 8 * z, 2 * z);
  g.fillStyle(0xfff8a7).fillRect(u - z, v - 2 * z, 2 * z, 3 * z).fillRect(u - z, v + 2 * z, 2 * z, z);
  g.lineStyle(4, 0xffc35d).lineBetween(u, v - 6 * z, u + 4 * side * z, v - 10 * z);
  spark(g, u + 4 * side * z, v - 10 * z, 8 + beat % 4);
}

export function fuseControls(canvas, session, pad) {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  function ready() {
    const s = session.state, me = s?.players[session.playerId];
    return session.connection === 'connected' && s?.phase === 'playing' && s.gameId === 'fuse' &&
      me?.connected && me.participating && !me.alive && me.actionAtMs + GUST_COOLDOWN_MS <= s.roundElapsedMs &&
      !s.entities.some(e => e.kind === 'gust');
  }
  function position(e) {
    const bounds = canvas.getBoundingClientRect(), arena = arenaFor(session.state);
    return {
      x: Math.min(arena.width, Math.max(0, (e.clientX - bounds.left) * canvas.width / bounds.width - pad)),
      y: Math.min(arena.height, Math.max(0, (e.clientY - bounds.top) * canvas.height / bounds.height - pad)),
    };
  }
  function cancel() {
    const drag = drags.get(canvas);
    drags.delete(canvas);
    if (drag?.pointer != null && canvas.hasPointerCapture(drag.pointer)) canvas.releasePointerCapture(drag.pointer);
  }
  function begin(pointer, { x, y }) {
    drags.set(canvas, { ready, cancel, x, y, fromX: x, fromY: y, pointer, round: session.state.round,
      id: session.playerId, previous: session.state.players[session.playerId].actionAtMs });
  }
  function finish(drag, { x, y }) {
    cancel();
    const { fromX, fromY, round, previous, id } = drag;
    if (!ready() || session.state.round !== round || id !== session.playerId) return;
    const action = { action: 'gust', round, previous, fromX, fromY, x, y };
    if (gustAngle(action) !== null) session.send('action', action);
  }
  canvas.addEventListener('pointerdown', e => {
    if (!ready() || !e.isPrimary || e.button !== 0 || drags.has(canvas)) return;
    try { canvas.setPointerCapture(e.pointerId); }
    catch { return; }
    cursors.delete(canvas);
    begin(e.pointerId, position(e));
  }, options);
  canvas.addEventListener('pointermove', e => {
    const drag = drags.get(canvas);
    if (drag?.pointer !== e.pointerId) return;
    if (!ready() || session.state.round !== drag.round) return cancel();
    Object.assign(drag, position(e));
  }, options);
  canvas.addEventListener('pointerup', e => {
    const drag = drags.get(canvas);
    if (drag?.pointer !== e.pointerId) return;
    finish(drag, position(e));
  }, options);
  for (const type of ['lostpointercapture', 'pointercancel']) {
    canvas.addEventListener(type, e => { if (drags.get(canvas)?.pointer === e.pointerId) cancel(); }, options);
  }
  for (const type of ['blur', 'resize', 'pagehide', 'visibilitychange']) window.addEventListener(type, cancel, options);
  function gamepad(input, deltaMs) {
    const drag = drags.get(canvas);
    if (drag?.pointer != null) return; // A captured pointer owns this gesture.
    const { state, playerId } = session;
    let cursor = cursors.get(canvas);
    if (!input?.connected || !ready() || (cursor && (cursor.round !== state.round || cursor.id !== playerId))) {
      if (drag) cancel();
      cursors.delete(canvas);
      return;
    }
    const { width, height } = arenaFor(state);
    if (!cursor) {
      cursor = { round: state.round, id: playerId, x: width / 2, y: height / 2 };
      cursors.set(canvas, cursor);
    }
    if (drag && !input.held.has(0)) return finish(drag, cursor);
    if (!drag && input.pressed.has(0)) begin(null, cursor);
    const distance = Math.min(50, deltaMs) * .36;
    cursor.x = Math.max(0, Math.min(width, cursor.x + input.x * distance));
    cursor.y = Math.max(0, Math.min(height, cursor.y + input.y * distance));
    const aiming = drags.get(canvas);
    if (aiming) { aiming.x = cursor.x; aiming.y = cursor.y; }
  }
  return { gamepad, destroy() { cancel(); cursors.delete(canvas); listeners.abort(); } };
}
