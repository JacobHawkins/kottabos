import { MOON, ORBITS, PLANET, canAim, flyShip, inRing } from '../shared/moon.js';
import { STEP_MS } from '../shared/constants.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';

const ink = 0x11152f, ice = 0x95fffa, cream = 0xfff9d3, gold = 0xffc442;
const drags = new WeakMap();

export function moonControls(canvas, session, pad) {
  const listeners = new AbortController(), options = { signal: listeners.signal };
  const me = () => session.state?.players[session.playerId];
  const ready = () => session.connection === 'connected' && canAim(session.state, me());
  const cancel = () => {
    const drag = drags.get(canvas);
    drags.delete(canvas);
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
  };
  function position(event) {
    const box = canvas.getBoundingClientRect();
    return { x: (event.clientX - box.left) * canvas.width / box.width - pad,
      y: (event.clientY - box.top) * canvas.height / box.height - pad };
  }
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !ready()) return;
    const point = position(event);
    const radius = Math.max(36, 25 * canvas.width / canvas.getBoundingClientRect().width);
    if (Math.hypot(point.x - me().x, point.y - me().y) > radius) return;
    event.preventDefault();
    try { canvas.setPointerCapture(event.pointerId); } catch { return; }
    drags.set(canvas, { id: event.pointerId, point, round: session.state.round, launch: session.state.moonLaunch, x: 0, y: 0 });
  }, options);
  function pull(event) {
    const d = drags.get(canvas);
    if (!d || d.id !== event.pointerId) return;
    if (!ready() || d.round !== session.state.round || d.launch !== session.state.moonLaunch) return cancel();
    const point = position(event);
    const dx = d.point.x - point.x, dy = d.point.y - point.y;
    const length = Math.max(MOON.maxPull, Math.hypot(dx, dy));
    d.x = dx / length;
    d.y = dy / length;
    return d;
  }
  canvas.addEventListener('pointermove', pull, options);
  canvas.addEventListener('pointerup', event => {
    const d = pull(event);
    if (!d) return;
    const { round, launch, x, y } = d;
    cancel();
    session.send('action', { action: 'aim', round, launch, x, y });
  }, options);
  for (const name of ['lostpointercapture', 'pointercancel']) canvas.addEventListener(name, e => {
    if (drags.get(canvas)?.id === e.pointerId) cancel();
  }, options);
  for (const name of ['blur', 'resize', 'pagehide']) window.addEventListener(name, cancel, options);
  document.addEventListener('visibilitychange', cancel, options);
  return { destroy() { cancel(); listeners.abort(); } };
}

function sky(p, width, height, pad) {
  const { box, oval } = p, rand = scatter(7061);
  const cx = pad + PLANET.x / 2, cy = pad + PLANET.y / 2;
  box('#090f2b', 0, 0, width, height);
  // Two bands of deep space dust, and pinprick stars well behind the gold pickups.
  for (let i = 0; i < 660; i++) {
    const x = rand(width), y = height - .69 * x + rand(65) - 35;
    oval(i % 3 ? '#45227844' : '#2567ba55', x, y, 4 + rand(29), rand(6) + 1);
  }
  for (let i = 0; i < 980; i++) {
    box(i % 4 === 1 ? '#bcbcf9' : '#656394', rand(width), rand(height));
  }
  for (const [r, color] of [[122, '#6bfff9'], [121, '#248baa'], [119, '#15184ada']]) oval(color, cx, cy, r);
  for (let i = 0; i < 72; i++) {
    const a = i * Math.PI / 36, r = i % 6 ? 124 : 126;
    const x = cx + Math.sin(a) * r, y = cy + Math.cos(a) * r;
    if (i % 6 === 0) {
      oval('#33668a', x, y, 4);
      oval('#a4fff5', x, y, 2);
    } else box('#5288be', x, y, 2, 2);
  }
  // Purple gas giant. The north-lit bands follow the sphere's curvature.
  for (const [r, color] of [[37, '#8363fc26'], [29, '#9277fa55'], [25, '#b795fe'], [24, '#644ca6']]) {
    oval(color, cx, cy, r);
  }
  const bands = ['#ffe5a4', '#ffac83', '#ff8662', '#ef576c', '#ffbc7b', '#d64c77', '#934a97'];
  for (let y = -23; y <= 23; y++) {
    const size = Math.sqrt(23 ** 2 - y ** 2);
    for (let x = -Math.floor(size); x <= size; x++) {
      const row = (y + 23 - 3 * Math.cos(x / 10) + x * .13) / 7;
      const shade = Math.max(0, Math.min(6, Math.floor(row)));
      box(bands[shade], cx + x, cy + y);
      if (x > size * .61 - y * .15) box('#54237880', cx + x, cy + y);
    }
  }
  for (let i = -37; i <= 37; i++) {
    const y = cy - i * .25 + Math.sqrt(1 - (i / 37) ** 2) * 9;
    box('#83378c', cx + i, y, 1, 4);
    box('#ffe9b5', cx + i, y, 1, 2);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const x = cx + side * (142 + rand(80)), y = rand(height), r = rand(8) + 3;
      oval('#131533', x, y, r + 1);
      oval('#494475', x, y, r);
      oval('#79709d', x - 1, y - 2, r - 2);
      oval('#413c72', x - 2, y, Math.floor(r / 3));
    }
  }
  const restore = p.copy();
  let previous;
  return beat => {
    if (beat === previous) return;
    previous = beat;
    restore();
    for (let i = 0; i < 19; i++) {
      const x = i * 59 % width, y = i * 113 % height;
      const r = (i + beat) % 11 < 3 ? 2 : 1;
      box('#aac1fa', x - r, y, r * 2 + 1);
      box('#aac1fa', x, y - r, 1, r * 2 + 1);
    }
    for (let i = 0; i < 2; i++) {
      const x = i ? width - 52 : 49;
      const y = (beat * 4 + 125 * i) % (height + 40);
      for (let d = 0; d < 16; d++) box(d < 5 ? '#d8fefa' : '#5987dd', x + d, y - 2 * d, 2, 2);
    }
  };
}

function stamp(g, text, x, y, size, color) {
  const font = {
    Y: '101101010010010', O: '111101101101111', U: '101101101101111',
    1: '010110010010111', 2: '111001111100111', 3: '111001111001111',
  };
  for (const c of text) {
    for (let i = 0; i < 15; i++) {
      if (font[c][i] === '1') g.fillStyle(color).fillRect(x + (i % 3) * size, y + Math.floor(i / 3) * size, size, size);
    }
    x += size * 4;
  }
}

function satellite(g, state, pad, beat) {
  ORBITS.forEach((body, i) => {
    const x = pad + body.x, y = pad + body.y, active = i === state.moonOrbit;
    if (active) {
      g.lineStyle(2, ice, .4).strokeCircle(x, y, 30 + beat % 4);
      g.fillStyle(0x594daf).fillCircle(x, y, body.r + 2);
      g.fillStyle(0xd1d2fd).fillCircle(x - 2, y - 2, body.r - 1);
      g.fillStyle(0x8986d0).fillCircle(x + 5, y - 5, 5).fillCircle(x - 7, y + 3, 4);
      g.fillStyle(cream).fillRect(x - 8, y - 12, 6, 3);
    }
    if (state.gameStage !== 'orbit') return;
    g.lineStyle(3, active ? ice : 0x9e90d5).strokeCircle(x, y, 24);
    g.fillStyle(ink).fillCircle(x, y, 16);
    stamp(g, String(i + 1), x - 7, y - 12, 5, active ? ice : cream);
  });
}

function preview(g, player, vector, state, pad) {
  const x = pad + player.x, y = pad + player.y;
  const u = x - vector.x * MOON.maxPull, v = y - vector.y * MOON.maxPull;
  if (Math.hypot(vector.x, vector.y) > .02) {
    g.lineStyle(6, ink).lineBetween(x, y, u, v);
    g.lineStyle(3, gold).lineBetween(x, y, u, v);
    g.lineStyle(4, gold).strokeCircle(u, v, 10);
  }
  const ship = { x: player.x, y: player.y, vx: vector.x * MOON.speed, vy: vector.y * MOON.speed };
  for (let i = 1; i <= 24; i++) {
    flyShip(ship, state.moonOrbit, STEP_MS);
    if (i % 2) continue;
    const px = pad + ship.x, py = pad + ship.y;
    g.fillStyle(ink).fillCircle(px, py, 5);
    g.fillStyle(inRing(ship) ? ice : 0xff6591).fillCircle(px, py, 3);
  }
}

function ship(g, p, local, vector, pad, now, beat) {
  const color = Number.parseInt(p.color.slice(1), 16);
  const x = Math.max(22, Math.min(2 * PLANET.x + 2 * pad - 22, p.x + pad));
  const y = Math.max(23, Math.min(2 * PLANET.y + 2 * pad - 28, p.y + pad));
  const angle = vector.x || vector.y ? Math.atan2(vector.y, vector.x) : Math.atan2(PLANET.y - p.y, PLANET.x - p.x);
  const size = local ? 1.25 : 1, dx = Math.cos(angle) * size, dy = Math.sin(angle) * size;
  const point = (a, b) => [x + a * dx - b * dy, y + a * dy + b * dx];
  const triangle = (fill, a, b, c) => g.fillStyle(fill).fillTriangle(...point(...a), ...point(...b), ...point(...c));
  if (p.vx || p.vy) {
    triangle(0xf47842, [-35 - beat % 4 * 3, 0], [-11, -7], [-11, 7]);
    triangle(cream, [-26, 0], [-9, -5], [-9, 5]);
  }
  for (const s of [-1, 1]) {
    triangle(ink, [12, 0], [-17, 19 * s], [-12, 0]);
    triangle(color, [8, 0], [-14, 16 * s], [-10, 0]);
  }
  triangle(ink, [24, 0], [-13, -12], [-13, 12]);
  triangle(cream, [20, 0], [-10, -9], [-10, 9]);
  triangle(color, [13, 0], [-8, -6], [-8, 6]);
  g.fillStyle(ink).fillCircle(x, y, 6 * size);
  g.fillStyle(ice).fillCircle(x + 1, y - 1, 3 * size);
  const danger = !inRing(p) || now - p.dingAtMs < 750 && p.dingAtMs >= 0;
  if (local || danger) g.lineStyle(3, danger ? 0xff586e : ice).strokeCircle(x, y, local ? 32 : 24);
  if (local) {
    const above = y < 68 ? y + 36 : y - 64;
    const center = Math.max(28, Math.min(2 * PLANET.x + 2 * pad - 28, x));
    g.fillStyle(ink).fillRect(center - 28, above, 56, 28);
    stamp(g, 'YOU', center - 22, above + 4, 4, cream);
  }
  for (let j = 0; j < 2; j++) {
    g.fillStyle(ink).fillRect(x - 13 + j * 14, y + 20, 13, 9);
    g.fillStyle(j < p.hearts ? color : 0x534360).fillRect(x - 11 + j * 14, y + 22, 9, 5);
  }
}

export function drawMoon(g, state, pad, now, localId) {
  const beat = sceneryFrame(now, 95);
  const paint = fieldSurface(g.scene, 'moonshot', (p, w, h) => sky(p, w, h, pad / 2));
  paint(beat);
  for (const star of state.entities) {
    const x = star.x + pad, y = star.y + pad;
    const d = 11 + (beat + Number(star.id)) % 3;
    g.fillStyle(gold, .19).fillCircle(x, y, d + 2);
    g.fillStyle(gold).fillTriangle(x - d, y, x, y - 6, x + d, y)
      .fillTriangle(x - d, y, x, y + 6, x + d, y)
      .fillTriangle(x, y - d, x - 6, y, x, y + d)
      .fillTriangle(x, y - d, x + 6, y, x, y + d);
    g.fillStyle(cream).fillRect(x - 3, y - 3, 6, 6);
  }
  if (state.gameStage !== 'orbit') satellite(g, state, pad, beat);
  const me = state.players[localId];
  const drag = drags.get(g.scene.game.canvas);
  const vector = drag?.round === state.round && drag.launch === state.moonLaunch ? drag : { x: me?.aimX, y: me?.aimY };
  if (canAim(state, me)) preview(g, me, vector, state, pad);
  for (const p of Object.values(state.players)) {
    if (p.id !== localId && p.participating && p.alive) ship(g, p, false, { x: p.vx, y: p.vy }, pad, now, beat);
  }
  if (me?.participating && me.alive) {
    ship(g, me, true, state.gameStage === 'aim' ? vector : { x: me.vx, y: me.vy }, pad, now, beat);
  }
  // A resting ship can be parked on another orbit. Keep the pilot's three
  // markers legible until the moon is locked in place for aiming.
  if (state.gameStage === 'orbit') satellite(g, state, pad, beat);
}
