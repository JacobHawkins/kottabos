import { HOLD_MS, SOCKETS, SWITCH_RADIUS } from '../shared/coop.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { INK, CREAM, GOLD } from './landscape.js';

const bolt = [
  '.....###.', '....###..', '...###...', '..###....', '.#######.',
  '#######..', '...###...', '..###....', '..##.....', '.#.......',
];

function sparkworks({ box, oval, copy, stamp }, w, h, pad) {
  const random = scatter(828);
  box('#131629', 0, 0, w, h);
  // Copper bus bars and insulators sit just outside the play area.
  for (const x of [10, w - 12]) {
    for (const [dx, width, tint] of [[-4, 10, '#73364a'], [-3, 7, '#d16d42'], [-2, 2, '#ffb866']]) {
      box(tint, x + dx, 0, width, h);
    }
    for (let y = 0; y < h; y += 48) {
      for (let i = 0; i < 4; i++) {
        box('#16233b', x - 7, y + i * 5 - 9, 16, 5);
        box('#338497', x - 6, y + i * 5 - 9, 14, 3);
        box('#81d9c1', x - 5, y + i * 5 - 9, 5);
      }
    }
  }
  for (const y of [0, h - pad]) {
    for (let x = pad; x < w - pad; x += 24) {
      box('#373154', x, y + 2, 23, 20);
      box('#90605d', x, y + 3, 23, 2);
      for (let i = 0; i < 4; i++) box('#171832', x + 4 + i * 4, y + 8, 3, 10);
    }
  }
  box('#668c9b', pad - 2, pad - 2, w - 2 * pad + 4, h - 2 * pad + 4);
  box('#163045', pad, pad, w - 2 * pad, h - 2 * pad);
  for (let x = pad; x < w - pad; x += 24) {
    for (let y = pad; y < h - pad; y += 24) {
      box(random(2) ? '#244456' : '#204154', x, y, 23, 23);
      box('#365f69', x + 2, y + 2, 2, 2);
    }
  }
  for (const socket of SOCKETS) {
    const x = pad + socket.x / 2, y = pad + socket.y / 2;
    for (const d of [-3, 3]) {
      box('#397775', x - 28, y + d, 56, 2);
      box('#397775', x + d, y - 24, 2, 48);
    }
    for (const [radius, tint] of [[16, '#152438'], [14, '#40717a'], [12, '#142c43'], [10, '#285063']]) {
      oval(tint, x, y, radius);
    }
    for (const d of [-10, 10]) box('#759699', x + d - 1, y - 1, 3, 3);
    stamp(bolt, { '#': '#40707d' }, x - 4, y - 5);
  }
  const restore = copy();
  return (state, beat) => {
    restore();
    for (const padState of state.entities) {
      const x = pad + padState.x / 2, y = pad + padState.y / 2;
      const on = Boolean(padState.owner);
      const light = on ? '#71ffcb' : GOLD;
      oval(light + '28', x, y, 22 + beat % 3);
      oval(INK, x, y + 2, 21);
      oval(on ? '#226473' : '#984638', x, y + 2, 19);
      oval(light, x, y, 19);
      oval(on ? '#168587' : '#bd5928', x, y, 15);
      stamp(bolt, { '#': CREAM }, x - 8, y - 10, 2);
      for (const d of [-17, 16]) box(CREAM, x + d, y - 1, 2, 3);
    }
    for (let i = 0; i < state.team.goal; i++) {
      const x = w / 2 + (i - 3) * 18;
      oval(INK, x, 12, 7);
      oval(i < state.team.done ? '#78ffca' : '#536881', x, 12, 5);
      box(i < state.team.done ? CREAM : '#7b90a1', x - 2, 9, 4, 2);
    }
  };
}

export function drawSwitches(g, state, pad, now, overlay) {
  const paint = fieldSurface(g.scene, 'sparkworks', (p, w, h) => sparkworks(p, w, h, pad / 2));
  paint(state, sceneryFrame(now));
  const start = -Math.PI / 2;
  for (const s of state.entities) {
    if (!s.owner) continue;
    const x = pad + s.x, y = pad + s.y;
    overlay.fillStyle(0x102739).fillCircle(x, y + 25, 13);
    overlay.lineStyle(4, 0x77ffbe).lineBetween(x - 7, y + 24, x - 2, y + 29).lineBetween(x - 2, y + 29, x + 7, y + 19);
    if (state.team.heldMs > 0) {
      const end = start + 2 * Math.PI * Math.min(1, state.team.heldMs / HOLD_MS);
      overlay.lineStyle(6, 0xffffdf).beginPath().arc(x, y, SWITCH_RADIUS, start, end).strokePath();
    }
  }
}
