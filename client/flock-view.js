import { within } from '../shared/coop.js';
import { CALL_MS, CHARGE, GATE_RADIUS, GRASS, KEY_RADIUS, NAPPING, PENS, WHISTLE_RANGE, WINDUP } from '../shared/flock.js';
import { pose } from './crew.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { canopy, CREAM, INK, GOLD } from './landscape.js';

const TAU = Math.PI * 2;
const mint = '#81ffab';
const wool = {
  white: ['#fffedb', '#f2dfbb', '#be928d'],
  sleepy: ['#fff4ff', '#e6d1ef', '#aa8fd3'],
  black: ['#655175', '#473a5d', '#302945'],
  gold: ['#fff177', '#ffba31', '#d55e26'],
  ram: ['#ffcd92', '#e08956', '#ac5b4e'],
};

function post({ box }, x, y) {
  box('#503040', x - 3, y - 5, 7, 12);
  box('#bc6338', x - 2, y - 4, 5, 10);
  box('#e89b52', x - 2, y - 4, 3, 9);
  box('#ffd98c', x - 2, y - 4, 5, 2);
  box('#903f30', x - 1, y + 1, 2, 2);
}

function rail(p, x, y, length) {
  for (const offset of [-2, 3]) {
    p.box('#603347', x, y + offset, length, 4);
    p.box('#e38a45', x, y + offset + 1, length, 2);
    p.box('#ffce79', x, y + offset + 1, length);
  }
  for (let i = 0; i < length; i += 19) post(p, x + i, y);
  post(p, x + length, y);
}

function bloom({ box }, x, y, color) {
  box('#407a39', x - 2, y + 2, 5, 2);
  box(color, x - 1, y - 2, 3, 5);
  box(color, x - 2, y - 1, 5, 3);
  box(GOLD, x, y);
}

function pasture(p, w, h, pad) {
  const { box, oval, copy } = p, random = scatter(479);
  box('#428f50', 0, 0, w, h);
  box('#88be4b', pad - 3, pad - 3, w - pad * 2 + 6, h - pad * 2 + 6);
  for (let i = 0; i < 165; i++) {
    oval(['#71b04b7d', '#9ccc5080', '#70a74f73'][i % 3],
      pad + random(288), pad + random(192), 8 + random(20), 3 + random(9));
  }
  for (let i = 0; i < 1450; i++) {
    const x = random(w), y = random(h);
    box(i % 3 ? '#558b3f88' : '#d6e65c9d', x, y, 1 + random(3));
    if (i % 4 === 0) {
      box('#50843f', x - 1, y - 1, 2, 2);
      box('#bde052', x - 2, y - 2, 2);
    }
  }
  for (const { x, y } of GRASS) {
    const u = pad + x / 2, v = pad + y / 2;
    oval('#62a344', u, v, 19, 11);
    for (let i = 0; i < 66; i++) {
      const a = u - 15 + random(30), b = v - 6 + random(13);
      box('#367748', a, b, 2, 3);
      box('#89d444', a + i % 3 - 1, b - 1, 2, 2);
      box('#d1ea62', a + i % 3 - 1, b - 2, 2);
    }
    for (let i = 0; i < 4; i++) bloom(p, u - 14 + i * 9, v + random(12) - 6, i % 2 ? '#ff7a67' : CREAM);
  }
  for (const d of [-1, 1]) {
    const edge = w / 2 + d * 147;
    for (let i = 0; i < 62; i++) {
      const x = edge - i * d, r = 28 - i / 4 + random(6);
      box('#c8b25b', x, 130 - r, 1, r * 2);
      box('#e3c371', x, 135 - r, 1, r * 2 - 10);
      box('#c39753', x, 112 + random(36), random(3) + 1);
    }
    box('#533344', edge - 2, pad - 4, 5, 198);
    box('#e08949', edge - 1, pad - 4, 2, 198);
    for (let y = 31; y < h - 12; y += 18) post(p, edge, y);
    for (let y = 24; y < h; y += 33) canopy(p, edge + d * 20, y, 143 + y);
    for (const y of [96, 164]) rail(p, Math.min(edge, edge - d * 43), y, 43);
    for (let i = 0; i < 5; i++) {
      const x = edge - d * (12 + i % 3 * 9), y = 185 + Math.floor(i / 3) * 8;
      box('#975039', x - 5, y - 4, 11, 9);
      box('#f5b633', x - 5, y - 4, 10, 7);
      box('#ffe179', x - 5, y - 4, 10, 2);
      for (const dx of [-3, 2]) box('#a35c31', x + dx, y - 4, 1, 8);
    }
  }
  for (const y of [pad - 5, h - pad + 4]) {
    for (let x = 0; x < w; x += 8) {
      oval('#1b6c45', x, y < pad ? 0 : h, 12, 12 + random(6));
      bloom(p, x + random(4), y + random(12) - 6, [CREAM, '#ffd551', '#ffa787', '#ffc4d1'][random(4)]);
    }
    rail(p, pad - 3, y, w - pad * 2 + 6);
  }
  // Straw-roofed hen houses. A few curious hens watch over the fence.
  for (const x of [89, w - 89]) {
    box(INK, x - 12, 5, 25, 16);
    box('#c34c38', x - 11, 5, 23, 15);
    box('#75353d', x - 4, 11, 9, 9);
    for (let i = 0; i < 8; i++) {
      box('#783345', x - 10 - i, i + 1, 21 + i * 2, 2);
      box(i % 2 ? '#ffc258' : '#ffe597', x - 9 - i, i, 19 + i * 2);
    }
  }
  const restore = copy();
  return beat => {
    restore();
    for (const x of [89, w - 89, 116, w - 125]) {
      const y = (beat + x) % 10 < 3 ? 16 : 14;
      oval(INK, x, y + 2, 4, 3);
      oval(CREAM, x, y + 1, 3, 3);
      box('#e43944', x - 2, y - 4, 4, 2);
      box(INK, x - 2, y, 1, 2);
      box(INK, x + 2, y, 1, 2);
      box('#ff852c', x - 1, y + 2, 3, 2);
    }
    for (let i = 0; i < 5; i++) {
      const u = 18 + (i * 65 + beat * 2) % (w - 36), v = 27 + i * 44 + Math.sin(beat / 4 + i) * 9;
      const r = (beat + i) % 2 ? 2 : 1;
      oval(i % 2 ? '#fff7aa' : '#ff9783', u, v, r + 1, 1);
      box('#593844', u, v, 1, 3);
    }
  };
}

function gate(p, pen, side, pad, lit, open, beat) {
  const { box, oval, stamp, text } = p;
  const x = pad + pen.x / 2, y = pad + pen.y / 2, d = side === 'left' ? -1 : 1;
  const kx = pad + pen.key.x / 2, ky = pad + pen.key.y / 2;
  const shine = open ? mint : GOLD, label = open ? 'OPEN' : 'HOLD';
  if (lit) {
    for (let j = 0; j < 4; j++) {
      oval(INK, kx, ky + 20 + j * 6, 3);
      oval(shine, kx, ky + 20 + j * 6, 2);
    }
    oval(shine + '63', kx, ky, KEY_RADIUS / 2 + 4 + beat % 3);
    oval(INK, kx, ky, 21);
    oval(shine, kx, ky, 19);
    oval(open ? '#176553' : '#ae4837', kx, ky, 15);
    stamp(['..###.......', '.#####......', '##...#######', '##...#######', '.#####..#.#.', '..###...#.#.'],
      { '#': CREAM }, kx - 12, ky - 6, 2);
    box(INK, kx - 16, ky + 15, 32, 12);
    text(label, kx, ky + 21, shine);
    oval(shine + '4d', x, y, GATE_RADIUS / 2);
    for (const [color, r] of [[INK, 1], [shine, 0]]) {
      for (let i = 0; i < 3; i++) {
        const u = x - d * (19 + i * 9 - (beat % 4));
        for (let v = -7; v <= 7; v++) {
          box(color, u - d * Math.abs(v) - r, y + v - r, 3 + 2 * r, 1 + 2 * r);
        }
      }
    }
  }
  const edge = x - d * 4;
  if (!open) {
    for (const dx of [-4, 3]) {
      box(INK, edge + dx, y - 33, 5, 66);
      box(lit ? '#ce6033' : '#765445', edge + dx + 1, y - 32, 3, 65);
      box(lit ? GOLD : '#b18355', edge + dx + 1, y - 32, 1, 65);
    }
    for (const dy of [-22, 22]) post(p, edge, y + dy);
    if (lit) {
      oval(INK, edge, y - 5, 8);
      oval(GOLD, edge, y - 5, 6);
      oval(INK, edge, y - 5, 3);
      box(INK, edge - 9, y - 5, 19, 14);
      box(GOLD, edge - 7, y - 3, 15, 10);
      oval(INK, edge, y, 2);
      box(INK, edge, y + 2, 2, 3);
    }
  }
  for (const dy of [-33, 33]) {
    post(p, edge, y + dy);
    if (lit) oval(shine, edge, y + dy - 3, 3);
  }
}

function farmer({ box, oval }, x, beat, happy) {
  const y = 10 + beat % 2;
  oval(INK, x, y + 3, 10, 8);
  oval('#e0876a', x, y + 3, 9, 7);
  oval('#ffb882', x, y + 1, 8, 6);
  for (const d of [-1, 1]) {
    box(INK, x + d * 4 - 1, y, 2, happy ? 1 : 3);
    if (happy) box(INK, x + d * 4 + d, y + 1);
    oval('#823c35', x + d * 3, y + 6, 4, 2);
    oval('#ffbb87', x + d * 8, y + 9, 3, 2);
  }
  oval('#e96450', x, y + 3, 3, 2);
  oval(INK, x, y - 4, 10, 6);
  oval(GOLD, x, y - 4, 9, 5);
  box('#d63c3c', x - 9, y - 6, 19, 2);
  box(INK, x - 13, y - 4, 27, 4);
  box('#ffdc74', x - 12, y - 4, 25, 2);
}

function sheep(p, s, x, y, dir, beat, leap = 0) {
  const { box, oval, text } = p;
  const [light, mid, dark] = wool[s.kind];
  const asleep = s.power === NAPPING, upset = s.power === WINDUP || s.power === CHARGE;
  const hop = asleep ? -1 : leap + Math.max(0, Math.sin(beat * 1.6)) * (s.owner || upset ? 4 : 1);
  oval('#264a4180', x, y, 11, 4);
  y -= 8 + hop;
  if (s.power === WINDUP) x += beat % 2 ? 1 : -1;
  for (const dx of [-7, 4]) {
    const trot = asleep ? 0 : (beat % 2 ? -1 : 1) * Math.sign(dx);
    box(INK, x + dx + trot, y + 4, 4, 6);
    box('#b47064', x + dx + trot + 1, y + 5, 2, 3);
  }
  for (const [dx, dy, r] of [[-9, -3, 4], [-6, 1, 6], [0, 2, 6], [6, 1, 6], [-5, -5, 6], [2, -6, 6], [7, -4, 5]]) {
    oval(INK, x + dx * dir, y + dy, r);
  }
  for (const [dx, dy, r] of [[-9, -3, 3], [-6, 1, 5], [0, 2, 5], [6, 1, 5], [-5, -5, 5], [2, -6, 5], [7, -4, 4]]) {
    oval(dark, x + dx * dir, y + dy, r);
    oval(mid, x + dx * dir, y + dy - 1, r, r - 1);
    oval(light, x + dx * dir, y + dy - 2, r - 1, r - 2);
  }
  const u = x + 6 * dir, v = y + (upset ? 2 : 0);
  oval(INK, u, v, 7, 6);
  oval('#a96460', u, v, 6, 5);
  oval('#f6aa82', u, v - 1, 5, 4);
  for (const d of [-1, 1]) {
    oval(INK, u + d * 6, v - 4, 3, 2);
    oval('#f79091', u + d * 6, v - 4, 2, 1);
    const ex = u + d * 3;
    box(INK, ex - 1, v - 2, asleep ? 3 : 2, asleep ? 1 : 3);
    if (!asleep) box('#fff', ex, v - 2);
    if (upset) box(INK, ex + d - 1, v - 4, 3, 2);
    if (s.kind === 'ram') {
      oval(INK, u + d * 7, v - 6, 5);
      oval(GOLD, u + d * 7, v - 6, 4);
      oval('#924231', u + d * 7, v - 6, 2);
      box(CREAM, u + d * 7 - 2, v - 9, 4);
    }
  }
  box(INK, u - 1, v + 1, 3, 1);
  box('#ec465e', u, v + 2, 2, 2);
  if (asleep) {
    const z = beat % 7;
    text('Z', u + 3, v - 15 - z, INK);
    text('Z', u + 2, v - 16 - z, '#ffffff');
  }
  if (s.power === WINDUP) {
    oval(INK, u, v - 19, 7);
    oval('#f63549', u, v - 19, 6);
    text('!', u, v - 19, CREAM);
  }
  if (s.kind === 'gold') {
    box(INK, u - 5, v - 10, 11, 6);
    box(GOLD, u - 4, v - 9, 9, 4);
    for (const dx of [-4, 0, 4]) box(CREAM, u + dx, v - 11, 2, 4);
    box('#fb4249', u, v - 8, 2, 2);
  }
}

function farm(p, w, h, pad) {
  const paint = pasture(p, w, h, pad);
  const { box, oval, text } = p;
  let last, jumps = [];
  return (state, now, localId, usingPad) => {
    const beat = sceneryFrame(now, 100);
    const pen = PENS[state.gameStage];
    const me = state.players[localId];
    paint(beat);
    for (const [name, gatePen] of Object.entries(PENS)) {
      gate(p, gatePen, name, pad, gatePen === pen, gatePen === pen && state.team.ready, beat);
    }
    if (last?.round !== state.round) jumps = [];
    else if (last.tick !== state.tick && last.team.done < state.team.done) {
      for (const s of last.entities) {
        if (!state.entities.some(n => n.id === s.id)) jumps.push({ s, start: now, d: pen === PENS.left ? -1 : 1 });
      }
    }
    last = state;
    jumps = jumps.filter(jump => now - jump.start < 850);
    for (const { s, start, d } of jumps) {
      const t = (now - start) / 850;
      const x = pad + s.x / 2 + d * t * 52, y = pad + s.y / 2;
      sheep(p, s, x, y, d, beat, Math.sin(t * Math.PI) * 38);
      for (let i = 0; i < 8; i++) {
        box(i % 2 ? CREAM : mint, x + t * 29 * Math.sin(i), y - 14 + t * 29 * Math.cos(i), 3, 3);
      }
    }
    let cue = false;
    for (const s of [...state.entities].sort((a, b) => a.y - b.y)) {
      const x = pad + s.x / 2, y = pad + s.y / 2;
      const leader = state.players[s.owner];
      if (leader) {
        const dx = (leader.x - s.x) / 2, dy = (leader.y - s.y) / 2;
        const steps = Math.ceil(Math.hypot(dx, dy) / 6);
        for (let i = 1; i < steps; i++) {
          const t = i / steps;
          oval(INK, x + dx * t, y + dy * t, 2);
          oval(leader.color, x + dx * t, y + dy * t, 1);
        }
        oval(INK, x, y + 2, 11, 4);
        oval(leader.color, x, y + 2, 10, 3);
      }
      const dir = leader ? Math.sign(leader.x - s.x) || 1 : s.x > 288 ? -1 : 1;
      sheep(p, s, x, y, dir, beat + Number(s.id));
      if (leader) {
        box(INK, x - 10, y + 5, 21, 4);
        box(s.due - now < 1500 ? '#ff7347' : leader.color, x - 9, y + 6, 19 * Math.max(0, s.due - now) / CALL_MS, 2);
      } else if (usingPad && !cue && me?.participating && within(s, me, WHISTLE_RANGE) && s.power !== CHARGE) {
        cue = true;
        oval(INK, x, y + 9, 7);
        oval('#14855e', x, y + 9, 6);
        text('A', x, y + 9, CREAM);
      }
    }
    box(INK, w / 2 - 46, 6, 92, 14);
    const safe = state.team.done === state.team.goal;
    const caption = safe ? 'ALL HOME!' : state.entities.length ? (pen === PENS.left ? '←  LEFT PEN' : 'RIGHT PEN  →') : 'SWAP SIDES!';
    text(caption, w / 2, 13, state.team.ready ? mint : CREAM);
    const left = state.gameEndsMs - now;
    if (safe || left < 10_000) farmer(p, safe ? 230 : 230 + left / 80, beat, safe);
  };
}

export function draw(g, state, pad, now, localId, overlay, usingPad) {
  const paint = fieldSurface(g.scene, 'butterbell', (p, w, h) => farm(p, w, h, pad / 2));
  paint(state, now, localId, usingPad);
  for (const player of Object.values(state.players)) {
    if (!player.participating || !player.connected) continue;
    const age = now - player.actionAtMs;
    if (age < 660) {
      const color = parseInt(player.color.slice(1), 16);
      overlay.lineStyle(5, color, 1 - age / 660).strokeCircle(player.x + pad, player.y + pad, WHISTLE_RANGE * age / 660);
    }
    if (player.id !== localId) continue;
    for (const sheep of state.entities) {
      if (!sheep.owner && within(sheep, player, WHISTLE_RANGE)) {
        g.lineStyle(3, 0xfffee0, .9).strokeEllipse(pad + sheep.x, pad + sheep.y + 3, 51, 17);
      }
    }
  }
}

export function mark(overlay, player, state, x, y, size, now, local, character) {
  if (player.stunnedUntilMs > now) {
    const t = (now - player.hitAtMs) / 740;
    character.sprite.setY(-Math.sin(t * Math.PI) * 24);
    for (let i = 0; i < 3; i++) {
      const angle = TAU * (t + i / 3);
      overlay.fillStyle(0xffe946).fillRect(x + 26 * Math.cos(angle), y - 32 + 12 * Math.sin(angle), 6, 6);
    }
  } else if (now - player.actionAtMs < 490) {
    pose(character, 'throw', now - player.actionAtMs);
    const u = x + (x > 565 ? -34 : 28) * size, v = y - 23 * size - (now - player.actionAtMs) * .05;
    overlay.fillStyle(0x261632).fillCircle(u, v, 8).fillRect(u + 2, v - 20, 6, 20).fillRect(u + 6, v - 20, 10, 7);
    overlay.fillStyle(0xfff9a1).fillCircle(u, v, 5).fillRect(u + 4, v - 18, 2, 18).fillRect(u + 6, v - 18, 8, 3);
  } else if (!state.entities.length) pose(character, 'cheer', now);
}
