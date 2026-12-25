import { arenaFor } from '../shared/arena.js';
import { brinkBounds, throwingRocks, ROCK_FLIGHT_MS, ROCK_IMPACT_MS, ROCK_RADIUS } from '../shared/brink.js';

const directions = {
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
};

function margin(state) {
  return state.gameId === 'brink' ? brinkBounds(state.roundElapsedMs).inset + .01 : 0;
}

function thrower(session) {
  const s = session.state;
  const player = s?.players[session.playerId];
  if (session.connection === 'connected' && player?.connected && throwingRocks(s, player)) return player;
}

export function rockControls(canvas, session, pad) {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let cursor, press;

  function fire({ x, y, round }) {
    const me = thrower(session);
    const state = session.state;
    if (!me || state.round !== round || state.roundElapsedMs < me.rockReadyMs) return;
    const { width, height } = arenaFor(state);
    const min = margin(state);
    if (x >= min && y >= min && x < width - min && y < height - min) {
      session.send('action', { action: 'rock', round, ready: me.rockReadyMs, x, y });
    }
  }

  // Only a completed single tap counts. Leave touch-action alone so a
  // normal scroll, pinch, joystick drag or canceled gesture cannot shoot.
  canvas.addEventListener('pointerdown', e => {
    press = thrower(session) && e.button === 0 && e.isPrimary
      ? { id: e.pointerId, x: e.clientX, y: e.clientY, round: session.state.round } : null;
  }, options);
  const cancel = () => { press = null; };
  canvas.addEventListener('pointercancel', cancel, options);
  window.addEventListener('blur', cancel, options);
  canvas.addEventListener('pointermove', e => {
    if (press && Math.hypot(press.x - e.clientX, press.y - e.clientY) > 9) cancel();
  }, options);
  canvas.addEventListener('pointerup', e => {
    if (!press || press.id !== e.pointerId) return;
    const { round } = press;
    cancel();
    const rect = canvas.getBoundingClientRect();
    cursor = null;
    fire({ round, x: (e.clientX - rect.left) * canvas.width / rect.width - pad,
      y: (e.clientY - rect.top) * canvas.height / rect.height - pad });
  }, options);

  function constrain(state, dx = 0, dy = 0, step) {
    const { width, height, tileSize } = arenaFor(state);
    step ??= tileSize / 4;
    const min = margin(state) + 1;
    if (!cursor || cursor.round !== state.round) cursor = { round: state.round, x: width / 2, y: height / 2 };
    cursor.x = Math.max(min, Math.min(width - min, cursor.x + dx * step));
    cursor.y = Math.max(min, Math.min(height - min, cursor.y + dy * step));
    return cursor;
  }
  window.addEventListener('keydown', e => {
    if (!thrower(session) || e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented ||
        e.target.closest?.('button,a,select,input,textarea,[contenteditable=true],dialog')) return;
    const delta = directions[e.code];
    if (!delta && e.code !== 'Enter') return;
    e.preventDefault();
    if (delta) constrain(session.state, ...delta);
    else if (!e.repeat) fire(constrain(session.state));
  }, options);
  return {
    destroy: () => listeners.abort(),
    gamepad(input, deltaMs) {
      if (!input?.connected || !thrower(session)) return;
      const target = constrain(session.state, input.x, input.y, Math.min(50, deltaMs) * .36);
      if (input.pressed.has(0)) fire(target);
    },
    target() {
      if (!thrower(session)) cursor = null;
      return cursor && constrain(session.state);
    },
  };
}

export function drawRocks(g, state, pad, now, target) {
  if (target) {
    const x = pad + target.x, y = pad + target.y;
    for (const [line, color] of [[6, 0x211931], [3, 0xffffff]]) {
      g.lineStyle(line, color).strokeCircle(x, y, ROCK_RADIUS);
      g.lineBetween(x - 10, y, x + 10, y).lineBetween(x, y - 10, x, y + 10);
    }
  }
  for (const rock of state.rocks) {
    const x = rock.x + pad, y = rock.y + pad;
    const age = now - rock.due;
    if (age >= 0) {
      const t = age / ROCK_IMPACT_MS;
      if (t > 1) continue;
      g.lineStyle(6, 0xfffdc9, 1 - t).strokeCircle(x, y, ROCK_RADIUS * (.7 + .7 * t));
      for (let i = 0; i < 9; i++) {
        g.fillStyle(i % 2 ? 0x423456 : 0xff8b44, 1 - t)
          .fillRect(x + Math.cos(i * .7) * 45 * t, y + Math.sin(i * .7) * 45 * t - 7, 7, 7);
      }
      continue;
    }
    const t = Math.max(0, 1 + age / ROCK_FLIGHT_MS);
    const dx = rock.x - rock.originX, dy = rock.y - rock.originY;
    const length = Math.hypot(dx, dy);
    const u = dx / length, v = dy / length;
    g.fillStyle(0xff2b25, .25 + .15 * t).fillCircle(x, y, ROCK_RADIUS);
    g.lineStyle(6, 0x3c1a38).strokeCircle(x, y, ROCK_RADIUS);
    g.lineStyle(3, 0xfff5aa).strokeCircle(x, y, ROCK_RADIUS);
    g.lineStyle(3, 0xff381b).strokeCircle(x, y, (1 - t) * ROCK_RADIUS);
    // A fixed arrow points along the incoming impulse, even at the rim.
    for (const [thick, color] of [[8, 0x271c36], [4, 0xfff6ad]]) {
      g.lineStyle(thick, color).lineBetween(x - u * 45, y - v * 45, x + 8 * u, y + 8 * v);
      for (const s of [-1, 1]) g.lineBetween(x + 8 * u, y + 8 * v, x - 6 * u + s * v * 12, y - 6 * v - s * u * 12);
    }
    const bx = Math.round(x - dx * (1 - t)), by = Math.round(y - dy * (1 - t));
    const top = by - Math.round(48 * Math.sin(Math.PI * t));
    g.fillStyle(0x271c36, .5).fillEllipse(bx, by, 24, 9);
    g.fillStyle(0x261632).fillCircle(bx, top, 13);
    g.fillStyle(0x8b7789).fillCircle(bx - 1, top - 1, 10);
    g.fillStyle(0x443855).fillRect(bx + 2, top - 2, 7, 8).fillRect(bx - 5, top + 4, 8, 5);
    g.fillStyle(0xffd9bc).fillRect(bx - 6, top - 7, 7, 4);
  }
}
