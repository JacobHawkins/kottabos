import { CORE_RADIUS, CRYSTAL, SHIELD_RADIUS } from '../shared/coop.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const TAU = Math.PI * 2;
const GEM = [
  '.......w.......', '......wca......', '.....wwcaa.....', '....whhcaab....',
  '...whhhcaaab...', '..whhhwcaaaab..', '.whhwwwhcaaaab.', 'whwwhhhchccaaab',
  'bwchhhhchhhccab', 'bchhhwwwhhhhaab', '.bchhwcwhhhaab.', '.bchhccchhhaab.',
  '..bcacccchaab..', '..bbaccccaabb..', '...bbaccaaab...', '....baacaab....',
  '.....bacab.....', '......bab......', '.......b.......',
];
const ICE = { w: '#fffdea', h: '#a0fffb', c: '#42dcff', a: '#5673e9', b: '#a888ff' };
const FIRE = { w: CREAM, h: '#ffcc7e', c: '#ff7f53', a: '#ec3c61', b: '#971d68' };

function star({ box }, x, y, r, color) {
  box(color, x - r, y, 2 * r + 1);
  box(color, x, y - r, 1, 2 * r + 1);
  box(CREAM, x, y);
}

// A brass compass set into the slate roof of the keep.
function keep(p, w, h, pad) {
  const { box, oval } = p, random = scatter(461);
  const x = w / 2, y = h / 2;
  box('#110e36', 0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    const u = random(w), v = random(h);
    oval(i % 2 ? '#be51cd18' : '#4767ff22', u, v, 17 + random(30), 4 + random(8));
  }
  for (let i = 0; i < 540; i++) star(p, random(w), random(h), i % 11 ? 0 : 2, '#9887f4');
  for (const [d, color] of [[-9, INK], [-7, '#86649d'], [-5, '#382550'], [-3, GOLD], [-2, INK]]) {
    const e = pad + d;
    box(color, e, e, w - 2 * e, h - 2 * e);
  }
  for (const v of [pad - 10, h - pad + 4]) {
    for (let u = pad + 12; u < w - pad; u += 24) {
      box(INK, u - 6, v, 13, 6);
      box('#786092', u - 5, v + 1, 11, 4);
      box('#d49ba6', u - 5, v + 1, 11);
      box('#574679', u + 2, v + 2, 4, 3);
    }
  }
  for (let v = pad; v < h - pad; v += 12) {
    for (let u = pad; u < w - pad; u += 24) {
      box(['#30315d', '#303665', '#35366a'][random(3)], u, v, 23, 11);
      box('#414879', u, v, 22);
      box('#424678', u + random(16), v + 3 + random(7), 2 + random(5));
    }
  }
  for (const u of [pad - 9, w - pad + 8]) {
    for (const v of [pad - 9, h - pad + 8]) {
      for (const [r, color] of [[14, INK], [12, '#a36a92'], [11, GOLD], [10, '#413679'], [7, INK]]) oval(color, u, v, r);
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        box('#e2af8f', u + 10 * Math.cos(a) - 1, v + 10 * Math.sin(a) - 1, 3, 3);
      }
      star(p, u, v, 5, '#65e6ff');
    }
  }
  // Winged stars inlaid on either side of the dial.
  for (const u of [pad + 29, w - pad - 29]) {
    for (let i = -27; i <= 27; i++) {
      const r = Math.round((27 - Math.abs(i)) ** 2 / 48);
      box('#55548a', u - r, y + i, 2 * r + 1);
      box('#77679b', u, y + i, r + 1);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const a = 21 - 4 * i, v = y + 5 * i - 7;
        box('#59568a', u + (s < 0 ? -a : 0), v, a, 4);
        box('#716398', u + s * a - 1, v - 3, 3, 5);
      }
    }
    oval('#32315f', u, y, 8);
    star(p, u, y, 5, '#8677af');
  }
  for (const [r, color] of [[89, '#424480'], [88, '#262651'], [83, '#796293'], [82, '#39346a']]) oval(color, x, y, r);
  for (let i = 0; i < 64; i++) {
    const a = i * TAU / 64, dx = Math.cos(a), dy = Math.sin(a);
    box('#a687ac', x + 86 * dx, y + 86 * dy, 2, 2);
    if (i % 8) continue;
    const reach = i % 16 ? 64 : 79;
    for (let r = 27; r < reach; r++) {
      const half = (reach - r) / 4;
      for (let s = -half; s <= half; s++) {
        box(s < 0 ? '#60538a' : '#48417a', x + dx * r - dy * s, y + dy * r + dx * s, 2, 2);
      }
    }
  }
  const radius = CORE_RADIUS / 2;
  for (const [d, color] of [[3, INK], [1, '#bd777c'], [0, GOLD], [-1, INK], [-5, '#39408b'], [-6, '#24205c']]) {
    oval(color, x, y, radius + d);
  }
  const restore = p.copy();
  return (beat, damaged) => {
    restore();
    const bob = Math.round(Math.sin(beat * .45) * 2);
    oval(damaged ? '#ff443855' : '#53bfff33', x, y, 24 + bob);
    oval('#100d41', x, y + 20, 12 - bob, 3);
    p.stamp(GEM, damaged ? FIRE : ICE, x - 15, y + bob - 21, 2);
    star(p, x - 9, y + bob - 11, 3 + bob, '#ffffff');
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + beat * .04;
      star(p, x + Math.cos(a) * 26, y + Math.sin(a) * 26, i % 2 ? 1 : 2, damaged ? GOLD : '#91bbff');
    }
  };
}

function incoming(g, overlay, meteor, pad, elapsed, now, beat) {
  const dx = Math.cos(meteor.power), dy = Math.sin(meteor.power);
  const tx = pad + CRYSTAL.x + dx * CORE_RADIUS, ty = pad + CRYSTAL.y + dy * CORE_RADIUS;
  // Advance only the display, stopping at the exact impact point until the next patch.
  const progress = Math.max(0, Math.min(1, (now - elapsed) / Math.max(1, meteor.due - elapsed)));
  const x = pad + meteor.x + (tx - pad - meteor.x) * progress;
  const y = pad + meteor.y + (ty - pad - meteor.y) * progress;
  const urgent = meteor.due - now < 750;
  g.lineStyle(8, 0x161138, .85).lineBetween(x, y, tx, ty);
  g.lineStyle(3, urgent ? 0xff5963 : 0xffac49).lineBetween(x, y, tx, ty);
  const distance = Math.hypot(x - tx, y - ty);
  for (let d = 0; d < distance - 24; d += 32) {
    const u = tx + dx * d, v = ty + dy * d;
    const r = d ? 7 : 11;
    for (const [width, color] of [[9, 0x451537], [5, 0xfff493]]) {
      for (const s of [-1, 1]) g.lineStyle(width, color).lineBetween(u, v, u + r * (dx - s * dy), v + r * (dy + s * dx));
    }
  }
  // Ember trail points back toward the edge that launched this rock.
  for (const [size, tint] of [[19, 0xf43843], [15, 0xff8123], [11, 0xffdf52]]) {
    for (let i = 0; i < size / 2; i++) {
      const drift = Math.sin(beat + i) * i * .65;
      const u = x + dx * 5 * i - dy * drift, v = y + dy * 5 * i + dx * drift;
      overlay.fillStyle(tint).fillCircle(u, v, size - i * 2);
    }
  }
  for (let i = 0; i < 4; i++) {
    const d = (beat * 4 + 7 * i) % 32 + 16, gap = (i % 2 ? -1 : 1) * (12 + i);
    overlay.fillStyle(i < 2 ? 0xffdf52 : 0xff7844).fillRect(x + dx * d - dy * gap, y + dy * d + dx * gap, 4, 4);
  }
  overlay.fillStyle(0xfff3a7).fillCircle(x, y, 17);
  overlay.fillStyle(0x4d1a45).fillCircle(x, y, 14);
  overlay.fillStyle(0xad3752).fillRect(x - 9, y - 8, 11, 8).fillRect(x + 2, y, 7, 8);
  overlay.fillStyle(0xff984c).fillRect(x - 8, y - 8, 6, 4).fillRect(x - 2, y - 4, 5, 5);
}

export function drawMeteors(g, state, pad, now, playerId, overlay) {
  const beat = sceneryFrame(now, 90);
  const draw = fieldSurface(g.scene, 'starfall-keep', (p, w, h) => {
    const paint = keep(p, w, h, pad / 2);
    let last, lastBeat, damaged, hurtUntil = 0, bursts = [];
    return (state, beat, now) => {
      if (last?.round !== state.round) {
        bursts = [];
        hurtUntil = 0;
      } else if (last.tick !== state.tick) {
        if (last.team.lives > state.team.lives) hurtUntil = now + 520;
        else for (const m of last.entities) {
          if (!state.entities.some(e => e.id === m.id)) bursts.push({ x: pad + m.x, y: pad + m.y, start: now });
        }
      }
      if (beat !== lastBeat || damaged !== (now < hurtUntil)) {
        damaged = now < hurtUntil;
        paint(beat, damaged);
        lastBeat = beat;
      }
      last = state;
      bursts = bursts.filter(b => now - b.start < 420);
      return { bursts, damaged };
    };
  });
  const { bursts, damaged } = draw(state, beat, now);
  if (damaged) overlay.lineStyle(6, 0xff5353).strokeCircle(pad + CRYSTAL.x, pad + CRYSTAL.y, CORE_RADIUS);
  for (const m of state.entities) incoming(g, overlay, m, pad, state.roundElapsedMs, now, beat);
  for (const p of Object.values(state.players)) {
    if (!p.connected || !p.participating || !p.alive) continue;
    const x = p.x + pad, y = p.y + pad, mine = p.id === playerId;
    g.fillStyle(0x5affec, mine ? .16 : .08).fillCircle(x, y, SHIELD_RADIUS);
    g.lineStyle(7, 0x132445, .85).strokeCircle(x, y, SHIELD_RADIUS);
    g.lineStyle(mine ? 5 : 3, mine ? 0xffffff : 0x6bffe3).strokeCircle(x, y, SHIELD_RADIUS);
  }
  for (const { x, y, start } of bursts) {
    const age = Math.max(0, now - start);
    const r = 21 + sceneryFrame(age, 38) * 3;
    overlay.lineStyle(5, 0x86ffd8, 1 - age / 420).strokeCircle(x, y, r);
    for (const [w, color] of [[12, 0x122345], [6, 0x86ffd8]]) {
      overlay.lineStyle(w, color).lineBetween(x - 12, y, x - 3, y + 9).lineBetween(x - 3, y + 9, x + 14, y - 10);
    }
  }
}
