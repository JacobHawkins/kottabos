import { DOOR, grips, holders, ROOMS, RUG, WALL } from '../shared/moving.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK, canopy } from './landscape.js';
import { pose } from './crew.js';

const mint = '#76ffcc', wood = '#8c4450';
const paint = {
  '#': INK, h: CREAM, o: GOLD, y: '#ffb376', d: '#653456', l: '#ffefdf', v: '#9a4050',
  r: '#d83d51', p: '#ff6b5d', s: '#ffae78', t: '#63cee0', u: '#3789b3',
  b: '#374170', n: '#5d5b91', w: '#b65f41', a: '#e38d4b', i: '#aff8ee',
};

// Back cushions, keys, fridge magnets, place settings and a cabinet full of
// best china. The same stamps furnish the rooms once the load is delivered.
const cargo = {
  couch: [
    '..###################..',
    '.#sssssssssssssssssss#.',
    '.#sppppppvpppvpppppps#.',
    '.#ppprppprppprpprpppp#.',
    '.#rrrrrrrvrrrvrrrrrrr#.',
    '##ss#vvvvvvvvvvvvv#ss##',
    '#sppr#sssssssssss#rpps#',
    '#rppv#ppppppppppp#vppr#',
    '#vrrv#rrrrrrrrrrr#vrrv#',
    '.#vvvvvvvvvvvvvvvvvvv#.',
    '..###################..',
  ],
  fridge: [
    '.###################.',
    '#illllluillllllllllu#',
    '#ihiiiiuillllllllllt#',
    '#ihioiiuilllrllllllu#',
    '#ihiiiiuitllllllollu#',
    '#ihiiiiuiltlllllrllu#',
    '#iiibibuibtllllllllu#',
    '#ttttttutttttttttttu#',
    '#uuuuuu#uuuuuuuuuuub#',
    '.###################.',
  ],
  piano: [
    '.............##########.',
    '...........##bnnnnnnnn#.',
    '.......####bnnnbbbbbb#..',
    '..#####bnnnbbbbbbbbbb#..',
    '.#nnhbbbbbbbbbbbbbbbb#..',
    '.#nbbbbbbbbbbbbbbbbbb#..',
    '.#bbbbbbbboooobbbbbbb#..',
    '.#####################..',
    '.#nl#l##l#l#l##l#l#ln#..',
    '.#bl#l##l#l#l##l#l#lb#..',
    '.#blllllllllllllllllb#..',
    '.#bnnnnnnnnnnnnnnnnnb#..',
    '..###################...',
  ],
  cabinet: [
    '.####################.',
    '#haaaaaaaaaaaaaaaaaaw#',
    '#wvvvvvvvv#vvvvvvvvvd#',
    '#wiittttuu#iittttuubd#',
    '#witlllltu#itllltuubd#',
    '#wtutlltuo#oulluuuubd#',
    '#wuuuububb#uuububbbbd#',
    '#aaaaaaaaaaaaaaaaaawd#',
    '#wwwwwwwwwwwwwwwwwwvd#',
    '.####################.',
  ],
  table: [
    '..#####################..',
    '.#hoooooooooooooooooooa#.',
    '#oaaaaaiiiaaaaaiiiaaaaww#',
    '#aawwwillliwwwillliwwawd#',
    '#aawwwwiiiwwwwwiiiwwwawd#',
    '#ahhhhhhhhhhrhhhhhhhhhwd#',
    '#arrprrpprrrprrrpprrprwd#',
    '#oawwwwiiiwwwwwiiiwwwawd#',
    '#aawwwillliwwwillliwwawd#',
    '.#awwwwiiiwwwwwiiiwwawd#.',
    '.#wwwwwwwwwwwwwwwwwwwwd#.',
    '..#####################..',
  ],
};

function furniture({ box, stamp }, piece, x, y) {
  const rows = cargo[piece.kind], w = rows[0].length, h = rows.length;
  const cos = Math.cos(piece.angle), sin = Math.sin(piece.angle);
  if (!piece.angle) return stamp(rows, paint, x - w, y - h, 2);
  // Inverse sample the pixel grid so even a slow swivel stays solid.
  const rx = Math.ceil(Math.abs(cos) * w + Math.abs(sin) * h);
  const ry = Math.ceil(Math.abs(cos) * h + Math.abs(sin) * w);
  for (let j = -ry; j <= ry; j++) {
    let last, start;
    for (let i = -rx; i <= rx + 1; i++) {
      const u = Math.floor((w + (i + .5) * cos + (j + .5) * sin) / 2);
      const v = Math.floor((h + (j + .5) * cos - (i + .5) * sin) / 2);
      const color = paint[rows[v]?.[u]];
      if (color === last) continue;
      if (last) box(last, x + start, y + j, i - start);
      last = color;
      start = i;
    }
  }
}

function van({ box, oval, text, stamp }, pad) {
  const red = '#c4324d', light = '#ff7257', x = pad - 1, y = pad - 3;
  // Big double-decker removal lorry. White roof, teal windscreen, hazard ramp.
  for (const v of [54, 157]) {
    box(INK, 7, v, 26, 29);
    box('#575574', 9, v + 1, 11, 27);
    for (let i = 0; i < 7; i++) box(INK, 10, v + i * 4 + 1, 8, 2);
  }
  box(INK, 1, 77, 36, 86);
  box(red, 3, 79, 33, 81);
  box(light, 3, 79, 32, 74);
  box(INK, 9, 83, 23, 73);
  box('#285775', 11, 85, 19, 69);
  for (let i = 0; i < 60; i += 5) box('#57bbca', 11, 85 + i, 6, 4);
  box(CREAM, 21, 85, 8, 67);
  for (const v of [83, 149]) {
    box(INK, 0, v, 7, 8);
    box(GOLD, 1, v + 1, 5, 6);
    box(CREAM, 1, v + 1, 4, 3);
  }
  for (const [offset, color] of [[0, INK], [2, red], [4, light], [6, CREAM], [7, INK], [9, '#735373']]) {
    box(color, x + offset, y + offset, 98 - offset, 198 - 2 * offset);
  }
  for (let u = x + 9; u < x + 95; u += 8) {
    box('#96768a', u, y + 9, 7, 180);
    box('#b59096', u, y + 9, 1, 180);
    for (const v of [y + 10, y + 186]) box('#664466', u + 2, v, 2, 2);
  }
  for (const v of [y + 1, y + 190]) {
    for (let u = x + 8; u < x + 93; u += 11) box(CREAM, u, v + 2, 6, 2);
  }
  box(INK, x + 92, y + 5, 17, 188);
  box('#4c577c', x + 93, y + 6, 15, 186);
  for (let v = y + 7; v < y + 191; v += 8) {
    box('#98b3c0', x + 98, v, 8, 6);
    box('#bfd5cd', x + 99, v, 6, 1);
    stamp(['..#', '.##', '##.', '#..'], { '#': GOLD }, x + 92, v, 2);
  }
  box(INK, x + 17, 4, 68, 19);
  box(red, x + 19, 6, 64, 15);
  text('MOVE!', x + 51, 13, CREAM, 2);
  for (const v of [y + 9, y + 183]) {
    oval(INK, x + 5, v, 5);
    oval(GOLD, x + 5, v, 3);
  }
}

const rugs = [
  ['#176071', '#2d9fa2', '#91ffcd'],
  ['#9a3459', '#d9575c', '#ffda72'],
  ['#474586', '#8063ac', '#fdb7ee'],
];

function parcels({ box, oval, stamp }, y, beat, cat) {
  // The removal crew packed the house cat by mistake.
  for (const [x, dy] of [[76, -10], [53, 5], [99, 5]]) {
    const v = y + dy;
    oval('#46305388', x, v + 9, 14, 4);
    box(INK, x - 12, v - 10, 25, 20);
    box('#b57049', x - 11, v - 9, 23, 17);
    box('#f2ad60', x - 11, v - 9, 23, 7);
    box('#8d4c46', x - 10, v - 5, 21, 1);
    box('#ffdf85', x - 2, v - 9, 5, 17);
    box(CREAM, x + 4, v + 1, 6, 4);
    box(wood, x + 5, v + 2, 3);
    box(wood, x + 5, v + 3, 2);
    if (cat && x === 99) {
      const height = beat % 56;
      const rise = Math.max(0, Math.min(8, height - 4, 47 - height));
      box(INK, x - 11, v - 9, 22, 7);
      if (rise > 0) {
        stamp(['#.......#', '#o#####o#', '#yoyyyoy#', '#oyoyoyy#', '#yyyyyyy#', '#h#hhh#h#', '#hhhrhhh#'],
          paint, x - 9, v - 8 - rise, 2);
        box('#bd7647', x - 11, v - 2, 23, 9);
        box('#ffdf85', x - 2, v - 2, 5, 9);
        for (const dx of [-7, 7]) oval(CREAM, x + dx, v - 2, 2);
      }
    }
  }
}

function house(p, w, h, pad, random) {
  const { box, oval, stamp } = p;
  const start = pad + WALL / 2, end = pad + 288;
  box(INK, start - 6, pad - 6, w, 205);
  for (let i = 0; i < 3; i++) {
    const y = pad + ROOMS[i] / 2;
    const [dark, bright, tint] = rugs[i];
    box(wood, start + 5, y - 32, w, 64);
    for (let v = y - 24; v < y + 32; v += 8) {
      for (let u = end + 12; u > start + 4; u -= 26) {
        box(random(2) ? '#edb074' : '#df9263', u - 25, v, 25, 7);
        box('#ffc88a', u - 25, v, 23);
        box('#b86d56', u - 22, v + 4, 5);
      }
    }
    // Door lintels, panelled wallpaper and carved posts.
    box(dark, start, y - 34, w, 12);
    for (let u = start + 9; u < w; u += 5) box(bright, u, y - 34, 2, 10);
    box('#522c49', start + 4, y - 23, w, 2);
    box(INK, start - 6, y - 36, w, 4);
    box('#e77d52', start - 4, y - 35, w, 2);
    for (const sign of [-1, 1]) {
      const ty = y + sign * DOOR / 2;
      box(INK, start - 6, sign < 0 ? ty - 12 : ty, 13, 13);
      box(wood, start - 4, sign < 0 ? ty - 12 : ty, 9, 12);
      box(INK, start - 7, ty - 5, 15, 9);
      box('#c5714e', start - 6, ty - 4, 13, 6);
      box('#ffc784', start - 5, ty - 4, 10, 3);
      box(CREAM, start - 4, ty - 4, 6);
    }
    box('#edb074', start - 6, y - 16, 13, 32);
    for (const dx of [-3, 4]) box(wood, start + dx, y - 16, 1, 32);
    const x = pad + RUG / 2;
    for (let t = -17; t < 18; t += 3) box(CREAM, x - 39, y + t, 79, 2);
    box(INK, x - 36, y - 20, 73, 42);
    box(dark, x - 35, y - 19, 71, 39);
    box(tint, x - 33, y - 17, 67, 35);
    box(bright, x - 32, y - 16, 65, 33);
    for (const dy of [-13, 13]) for (let dx = -24; dx <= 24; dx += 8) {
      stamp(['..#..', '.#.#.', '#...#', '.#.#.', '..#..'], { '#': dark }, x + dx - 2, y + dy - 2);
    }
    for (const dx of [-29, 29]) for (const dy of [-7, 0, 7]) {
      box(dark, x + dx - 1, y + dy - 1, 3, 3);
      box(tint, x + dx, y + dy);
    }
    for (const dx of [-29, 29]) for (const dy of [-13, 13]) oval(tint, x + dx, y + dy, 2);
    // Sunlit windows and a flower pot on each sill.
    for (const dx of [-36, 35]) {
      box(INK, x + dx - 9, y - 35, 18, 13);
      box('#75caea', x + dx - 7, y - 34, 14, 11);
      box('#c8f4ec', x + dx - 7, y - 30, 13, 6);
      box(wood, x + dx - 1, y - 34, 2, 11);
      box('#c26348', x + dx - 11, y - 35, 4, 11);
      box('#ffce8e', x + dx - 10, y - 23, 21, 2);
    }
    stamp(['..g...g..', '.gGg.gGg.', 'ggGGgGgGg', '..ggGgg..', '###g#####', '.#oooow#.', '..#wwv#..', '..#####..'],
      { ...paint, g: '#14685b', G: '#7bbf3c' }, end + 6, y - 26, 2);
    box(INK, end + 8, y + 2, 13, 16);
    box(dark, end + 9, y + 3, 11, 13);
    oval(GOLD, end + 14, y + 8, 4);
    box(CREAM, end + 13, y + 5, 3, 3);
  }
  for (const base of [0, h - 18]) {
    for (let v = 0; v < 18; v += 6) {
      for (let u = start - 6; u < w; u += 12) {
        box(wood, u, base + v, 11, 6);
        box('#d8514b', u, base + v, 10, 5);
        box('#ff9163', u + 1, base + v, 4, 4);
      }
    }
  }
}

function garden(p, w, h, pad) {
  const { box, oval, copy } = p, random = scatter(672);
  box('#7cba49', 0, 0, w, h);
  for (let i = 0; i < 950; i++) {
    const x = random(193), y = random(h);
    box(random(2) ? '#99cb4a' : '#58a143', x, y, 2 + random(6), 2);
    if (!(i % 7)) {
      box('#378442', x, y + 2, 4, 2);
      box(i % 3 ? CREAM : '#ff9175', x + 1, y, 2, 2);
    }
  }
  for (const center of ROOMS) {
    for (let x = 119; x < 192; x += 16) for (let n = -1; n <= 1; n++) {
      const y = pad + center / 2 + n * 12 - 6;
      box('#548248', x, y + 2, 15, 11);
      box('#c4885b', x, y + 1, 15, 10);
      box('#ffd680', x, y, 15, 9);
      box(CREAM, x + 1, y, 11);
      oval('#eeb06a', x + 4, y + 4, 2, 1);
    }
  }
  for (let x = 6; x < 190; x += 24) for (const y of [0, h]) canopy(p, x, y, x * 41 + y);
  van(p, pad);
  house(p, w, h, pad, random);
  return copy();
}

function star(p, x, y, color) {
  p.box(color, x, y - 3, 1, 7);
  p.box(color, x - 3, y, 7);
  p.box(color, x - 1, y - 1, 3, 3);
}

function signs(p, piece, pad, beat) {
  const y = pad + ROOMS[piece.room] / 2, x = pad + RUG / 2;
  const tint = rugs[piece.room][2];
  if (piece.delivered) {
    p.oval(INK, x, y, 11);
    p.stamp(['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'], { '#': mint }, x - 7, y - 6, 2);
    return;
  }
  const width = piece.kind.length * 3 + 4;
  p.box(INK, x - width, y - 6, width * 2, 13);
  p.text(piece.kind, x, y, CREAM);
  for (const dx of [-28, 28]) star(p, x + dx, y + beat % 3 - 1, tint);
  for (let i = 0; i < 3; i++) {
    const u = pad + WALL / 2 - 30 + i * 13 + beat % 3;
    const arrow = ['##...', '.##..', '..##.', '...##', '..##.', '.##..', '##...'];
    p.stamp(arrow, { '#': INK }, u, y - 5, 2);
    p.stamp(arrow, { '#': i === beat % 3 ? '#ffffff' : tint }, u, y - 7, 2);
  }
}

function load(p, state, piece, index, pad, beat, now, gamepad) {
  const { oval, box, text } = p;
  const x = pad + piece.x / 2, y = pad + piece.y / 2;
  const crash = piece.bumps >= 3 && piece.kind === 'cabinet';
  if (piece.delivered || crash) {
    if (!piece.resetAt) return;
    const elapsed = 1 - (piece.resetAt - now) / (crash ? 1300 : 900);
    for (let i = 0; i < 16; i++) {
      const r = elapsed * (25 + i % 4 * 9);
      box(crash ? '#bceaf9' : [GOLD, CREAM, mint, '#ff6396'][i % 4],
        x + Math.sin(i * 7) * r, y + Math.cos(i * 7) * r - 40 * elapsed * (1 - elapsed), 3, 2);
    }
    if (crash) text('CRASH!', x, y, INK, 2);
    return;
  }
  const crew = holders(state, index), lifted = crew.length === piece.hands;
  const age = now - piece.bumpedAt, bonk = age < 380;
  const bob = lifted ? 5 + beat % 2 * 2 : 0;
  const length = Math.abs(Math.cos(piece.angle));
  oval('#321d4866', x, y + 4, 13 + length * 13, 20 - length * 10);
  furniture(p, piece, x + (bonk ? beat % 2 * 4 - 2 : 0), y - bob);
  if (bonk) {
    for (let i = 0; i < 5; i++) star(p, x - 27 + i * 13, y - bob - 14 - (i % 2) * 9, CREAM);
    box(INK, x - 19, y - 8, 38, 13);
    text(piece.kind === 'piano' ? 'PLONK!' : 'BONK!', x, y - 2, GOLD);
  }
  if (piece.kind === 'cabinet') {
    for (let i = 0; i < 3; i++) {
      oval(INK, x - 8 + i * 8, y + 17, 4);
      oval(i < piece.bumps ? '#ff654a' : mint, x - 8 + i * 8, y + 17, 3);
    }
  }
  grips(piece).forEach(({ x: u, y: v }, lane) => {
    if (crew.some(p => p.lane === lane)) return;
    const a = pad + u / 2, b = pad + v / 2;
    oval(INK, a, b, 9);
    oval(GOLD, a, b, 8);
    if (gamepad) text('A', a, b, INK);
    else {
      oval(INK, a, b, 5);
      oval(GOLD, a, b, 3);
      box(CREAM, a - 3, b - 7, 4, 2);
    }
  });
}

export function draw(g, state, pad, now, localId, overlay, usingPad) {
  const tick = sceneryFrame(now, 125);
  const paintLoad = fieldSurface(g.scene, 'primrose-place', (p, w, h) => {
    const restore = garden(p, w, h, pad / 2);
    return (s, beat, time, gamepad) => {
      restore();
      for (const y of [pad / 2 + 15, h - pad / 2 - 16]) {
        p.oval(beat % 4 < 2 ? CREAM : '#ed623b', pad / 2 + 4, y, 3);
      }
      if (s.moving.pieces.length === 1) {
        parcels(p, pad / 2 + 32, beat, true);
        parcels(p, pad / 2 + 160, beat, false);
      } else if (s.moving.pieces.length === 2) parcels(p, pad / 2 + 96, beat, true);
      for (let i = 0; i < 6; i++) {
        const x = 154 + Math.cos(beat / 5 + i) * 19, y = 22 + i * 36 + Math.sin(i + beat / 7) * 4;
        p.box(INK, x - 1, y - 1, 2, 3);
        for (const d of [-1, 1]) p.box(i % 2 ? CREAM : '#ff9987', x + d * 2 - 1, y - beat % 2 * 2, 2, 2);
      }
      for (const piece of s.moving.pieces) signs(p, piece, pad / 2, beat);
      s.moving.pieces.forEach((piece, i) => load(p, s, piece, i, pad / 2, beat, time, gamepad));
    };
  });
  paintLoad(state, tick, now, usingPad);
}

export function mark(g, player, state, x, y, size, now, local, character) {
  const piece = state.moving.pieces[player.haul - 1];
  if (!piece) {
    if (player.jumpedAtMs >= 0 && now - player.jumpedAtMs < 700) pose(character, 'cheer', now);
    return;
  }
  const age = now - piece.bumpedAt;
  pose(character, age < 320 ? 'hit' : 'push', now);
  character.sprite.setFlipX(player.x > piece.x);
  if (age < 320) {
    character.sprite.setY(-Math.sin(Math.PI * age / 320) * 13);
    character.container.setRotation((player.x > piece.x ? 1 : -1) * Math.sin(Math.PI * age / 320) * .42);
  }
  const angle = Math.atan2(piece.y - player.y, piece.x - player.x);
  const u = x + Math.cos(angle) * 13, v = y - 12 + Math.sin(angle) * 13;
  g.fillStyle(0x261732).fillCircle(u, v, 7).fillStyle(0xffc65c).fillCircle(u, v, 5);
}
