export const MOON = {
  columns: 24, rows: 16, size: 32, name: 'Starcatcher Basin',
  launches: 8, aimMs: 4800, flightMs: 2200, orbitMs: 2800,
  radius: 240, maxPull: 120, speed: 245,
};
export const PLANET = { x: 384, y: 256, r: 46, gravity: 1_480_000 };
export const ORBITS = [
  { x: 258, y: 256, name: 'West' }, { x: 384, y: 130, name: 'North' }, { x: 510, y: 256, name: 'East' },
].map(moon => ({ ...moon, r: 16, gravity: 180_000 }));

export function inRing(p) {
  return Math.hypot(p.x - PLANET.x, p.y - PLANET.y) <= MOON.radius;
}

// Softened gravity and an elastic deflection off each world's atmosphere.
// The server advances every ship this way. Only the first part of the same
// trajectory is shown to the player while aiming.
function attract(ship, body, dt) {
  const dx = body.x - ship.x, dy = body.y - ship.y;
  const pull = body.gravity * dt / (dx * dx + dy * dy + 24 ** 2) ** 1.5;
  ship.vx += pull * dx;
  ship.vy += pull * dy;
}

export function outsideBody(ship, body) {
  const dx = ship.x - body.x, dy = ship.y - body.y, distance = Math.hypot(dx, dy);
  const radius = body.r + 10;
  if (distance >= radius) return;
  const nx = distance ? dx / distance : 1, ny = distance ? dy / distance : 0;
  ship.x = body.x + nx * radius;
  ship.y = body.y + ny * radius;
  const approach = ship.vx * nx + ship.vy * ny;
  if (approach < 0) {
    ship.vx -= 1.92 * approach * nx;
    ship.vy -= 1.92 * approach * ny;
  }
}

export function flyShip(ship, orbit, dtMs) {
  const moon = ORBITS[orbit];
  const steps = Math.ceil(dtMs * .12 - 1e-8);
  if (!steps) return;
  const dt = dtMs / steps / 1000;
  for (let i = 0; i < steps; i++) {
    attract(ship, PLANET, dt);
    attract(ship, moon, dt);
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    outsideBody(ship, PLANET);
    outsideBody(ship, moon);
  }
}

export function canAim(state, me) {
  return state?.gameId === 'moon' && state.phase === 'playing' && state.gameStage === 'aim' &&
    state.roundElapsedMs < state.stageEndsMs && me?.connected && me.participating && me.alive;
}

export function moonOptions(state, me) {
  if (state?.gameId !== 'moon' || state.phase !== 'playing' || state.gameStage !== 'orbit' ||
      !me?.connected || !me.participating || me.alive || state.moonPilotId !== me.id ||
      state.roundElapsedMs >= state.stageEndsMs) return [];
  return ORBITS.map(m => m.name);
}

export function moonAction(state, me, index) {
  if (!Number.isInteger(index) || index < 0 || index >= moonOptions(state, me).length) return null;
  return { action: 'orbit', round: state.round, launch: state.moonLaunch, orbit: index };
}

export function moonStatus(state, me) {
  if (!me?.participating) return 'Spectating';
  const stars = me.fieldScore + (me.fieldScore === 1 ? ' star' : ' stars');
  if (state.gameStage === 'orbit') {
    const current = ORBITS[state.moonOrbit].name;
    return stars + (state.moonPilotId === me.id ? ' · Your moon! Choose an orbit · ' : ' · Moon moving · ') + current;
  }
  const launch = 'Launch ' + state.moonLaunch + '/' + MOON.launches;
  if (!me.alive) return launch + ' · Out · ' + stars + ' · Moon pilots rotate';
  const cue = state.gameStage === 'flight' ? (inRing(me) ? 'In flight' : 'Outside ring!')
    : me.aimX || me.aimY ? 'Aim set' : 'Drag ship back and release';
  return launch + ' · ' + stars + ' · ' + me.hearts + (me.hearts === 1 ? ' shield' : ' shields') + ' · ' + cue;
}
