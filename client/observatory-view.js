import { ALL_STARS, CENTER_PORTAL, GROVE, GROVE_TUNE, HOME_TUNE, PIANO, PORTALS, STARS } from '../shared/lobby.js';
import { STEP_MS } from '../shared/constants.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const NOTES = ['#ff648f', '#ff9854', '#ffdc56', '#9dec68', '#48eac9', '#56c2ff', '#9c87ff', '#ef8df8'];
const DIGITS = [
  ['.#.', '##.', '.#.', '.#.', '###'], ['###', '..#', '###', '#..', '###'],
  ['###', '..#', '.##', '..#', '###'], ['#.#', '#.#', '###', '..#', '..#'],
  ['###', '#..', '###', '..#', '###'], ['###', '#..', '###', '#.#', '###'],
  ['###', '..#', '..#', '.#.', '.#.'], ['###', '#.#', '###', '#.#', '###'],
];
const NUMBER_INK = { '#': '#1c1238' };
const HOME = {
  tune: HOME_TUNE, glow: '#ffb332', rim: '#fff894', shade: '#e04766',
  colors: { g: GOLD, r: '#ff7654', b: '#a33857', w: CREAM, d: '#542443', a: '#e48c59' },
  icon: [
    '......g..bb..', '.....grb.rb..', '....grrrbrb..', '...grrrrrbb..', '..grrrrrrrb..',
    '.grrrggrrrrb.', 'grrrrrrrrrrrb', 'bbbbbbbbbbbbb', '..wwwwwwwwa..', '..wddwwwdda..',
    '..wggwddgga..', '..wwwwddwwa..', '..aaaaddaaa..',
  ],
};
const FOREST = {
  tune: GROVE_TUNE, glow: '#32ebff', rim: '#a6ffda', shade: '#895fff',
  colors: { t: '#c49ffd', c: '#9467ee', w: '#fffbd9', b: '#5d42ad', p: '#84ffe1', a: '#a692ed' },
  icon: [
    '....ttttt....', '...tcccwwt...', '..tcwwccwwb..', '.tcwwwcccccb.', '.tccccccwwcb.',
    'twwccccbwwcbb', 'cccbbccbbcccb', 'bbbbbbbbbbbbb', '..ppppppppp..', '....awwwa....',
    '....wwwwa....', '...twwwwaa...', '....aaaaa....',
  ],
};
const STAR = [
  '......#......', '.....#x#.....', '.....#x#.....', '....#xxy#....', '####xxxxy####',
  '#xxxxxxxxxyy#', '.#xxxxxxxyy#.', '..#xxxxxyy#..', '...#xxxyy#...', '..#xxxyyyy#..',
  '..#xyy#yyz#..', '.#xy##.##yz#.', '.###.....###.',
];
const DIM = { '#': '#17143d', x: '#b3abef', y: '#8774d8', z: '#5b4ca5' };
const LIT = { '#': '#953d60', x: '#fff995', y: GOLD, z: '#f98442' };

function glint({ box }, x, y, radius, color) {
  box(color, x - radius, y, radius * 2 + 1);
  box(color, x, y - radius, 1, radius * 2 + 1);
  box('#ffffff', x, y);
}

// The same colors and large pixel numerals mark the playable keys and the
// two brass plaques on the upper rail, above the stars and player labels.
function tunePlaque({ box, stamp }, x, destination) {
  const { icon, colors, tune } = destination;
  box(INK, x - 2, 4, 120, 36);
  box('#8c4569', x, 3, 116, 38);
  box(GOLD, x, 3, 116, 35);
  box(CREAM, x + 2, 3, 112, 2);
  box(INK, x + 2, 6, 112, 30);
  stamp(icon, colors, x + 5, 8, 2);
  const slot = 80 / tune.length;
  tune.forEach((note, i) => {
    const u = x + 32 + slot * i;
    box(NOTES[note - 1], u + 1, 8, slot - 2, 26);
    box('#ffffff88', u + 1, 8, slot - 2, 2);
    box('#28134466', u + 1, 32, slot - 2, 2);
    stamp(DIGITS[note - 1], NUMBER_INK, u + slot / 2 - 6, 11, 4);
  });
}

// A brass-trimmed deck high above the clouds. The stars and portals sit on
// the same half-resolution grid as the cached scenery in the field games.
function deck(p, width, height) {
  const { box, oval } = p, random = scatter(7801);
  box('#131336', 0, 0, width, height);
  for (let i = 0; i < 650; i++) {
    box(i % 4 ? '#6259ac' : '#fff2b7', random(width), random(height));
  }
  for (const y of [height - 3, 3]) {
    for (let x = -20; x < width; x += 4) {
      const v = y + 11 * Math.sin(x / 30) + random(5);
      const size = 6 + random(12);
      oval('#46448f', x, v, size, 7);
      oval('#292566', x + 1, v + 2, size, 6);
    }
  }
  for (const [margin, shade] of [[16, INK], [17, '#82466a'], [19, GOLD], [20, '#aa6b64'], [22, '#34285e']]) {
    const w = width - 2 * margin, h = height - 2 * margin;
    box(shade, margin, margin + 7, w, h - 14);
    box(shade, margin + 3, margin + 3, w - 6, h - 6);
    box(shade, margin + 7, margin, w - 14, h);
  }
  for (let y = 24; y < height - 24; y += 24) {
    for (let x = 24; x < width - 24; x += 24) {
      box(['#373567', '#393768', '#3a386b'][random(3)], x, y, 23, 23);
      box('#48427a', x, y, 23);
      box('#645188', x, y, 2, 2);
      box('#4a447d', x + 9, y + 10, 4, 2);
      box('#4a447d', x + 10, y + 9, 2, 4);
    }
  }
  // Clockwork dial and minute marks inlaid into the floor.
  const cx = width / 2, cy = 117;
  for (const [r, color] of [[88, '#292553'], [86, '#966988'], [85, '#4e437e'], [76, '#97698a'],
    [75, '#302b5a'], [72, '#433b77'], [56, '#6960a6'], [55, '#39366e'], [23, '#625495'], [21, '#403572']]) {
    oval(color, cx, cy, r);
  }
  for (let i = 0; i < 60; i++) {
    const angle = i * Math.PI / 30;
    const x = cx + Math.cos(angle) * 81, y = cy + Math.sin(angle) * 81;
    if (i % 5 === 0) glint(p, x, y, 3, '#d39b80');
    else box('#887ab5', x, y, 2, 2);
  }
  for (let i = 0; i < 430; i++) {
    box(i % 3 ? '#63609a' : '#a296ca', 24 + random(width - 48), 24 + random(height - 48));
  }
  for (const side of [-1, 1]) {
    const x = cx + side * 178;
    if (side === -1) {
      oval('#88579c', x, 24, 21);
      oval('#ffad82', x, 22, 19);
      oval('#fff2af', x - 2, 20, 17);
      oval('#413880', x + 6, 16, 15);
      glint(p, x + 6, 16, 5, '#fbd394');
    } else {
      oval('#9a66cc', x, 24, 22);
      oval('#f982ad', x, 21, 19);
      oval('#ffb78f', x - 2, 18, 15);
      for (const [dx, dy, w] of [[-14, -13, 15], [-15, -10, 24], [-5, -2, 13], [-8, 8, 20]]) {
        box('#ffe2a7', x + dx, 22 + dy, w, 2);
        box('#f48984', x + dx + 2, 24 + dy, w - 3);
      }
      for (let i = -30; i <= 30; i++) {
        const y = 24 - Math.round(i / 3) + Math.round(6 * Math.sqrt(1 - (i / 30) ** 2));
        box('#9a5196', x + i, y, 1, 5);
        box(GOLD, x + i, y, 1, 3);
        box(CREAM, x + i, y);
      }
    }
    // Pipes of two small organs flank the rainbow keys.
    for (let i = 0; i < 5; i++) {
      const u = cx + side * (139 + i * 10), v = 184 + i * 11;
      box(INK, u - 5, v, 11, 70 - i * 11);
      box('#843b74', u - 4, v, 9, 68 - i * 11);
      box('#ff9767', u - 4, v, 6, 68 - i * 11);
      box('#ffda70', u - 3, v, 2, 68 - i * 11);
      oval(INK, u, v, 5, 3);
      oval(GOLD, u, v, 4, 2);
      oval('#7e3957', u, v, 3, 1);
    }
    const base = cx + side * 159;
    box(INK, base - 26, 248, 53, 10);
    box('#cf6759', base - 25, 249, 51, 7);
    box(GOLD, base - 25, 249, 51, 2);
  }
  tunePlaque(p, cx - 144, HOME);
  tunePlaque(p, cx + 27, FOREST);
}

function ring(p, x, y, frame, side) {
  const { oval, box } = p;
  const color = side ? '#fc80e8' : '#48f4f2';
  oval('#231b52', x, y + 5, 23, 19);
  oval('#815387', x, y, 23, 19);
  oval(GOLD, x, y, 22, 18);
  oval(INK, x, y, 21, 17);
  oval(color, x, y, 18, 14);
  oval(side ? '#9839ae' : '#2d73c1', x, y, 16, 12);
  oval('#171234', x, y + 1, 13, 9);
  for (let i = 0; i < 36; i++) {
    const angle = (frame * .22 + i * .315) * (side ? -1 : 1);
    const r = 4 + i / 3;
    box(i % 12 === 0 ? '#fff4e9' : color, x + Math.cos(angle) * r, y + Math.sin(angle) * r * .7, 2, 2);
  }
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2 + frame * .17;
    glint(p, x + Math.cos(angle) * 20, y + Math.sin(angle) * 16, 2, CREAM);
  }
}

function travelPortal(p, pad, frame, destination) {
  const { oval, box, stamp } = p;
  const { icon, colors, glow, rim, shade } = destination;
  const x = pad + CENTER_PORTAL.x / 2, y = pad + CENTER_PORTAL.y / 2;
  // A pulsing halo and three comet tails circle the destination crest.
  const pulse = Math.round(2 * Math.sin(frame * .24));
  oval(glow + '30', x, y, 32 + pulse, 29 + pulse);
  oval(glow + '60', x, y, 28 + pulse, 25 + pulse);
  oval(INK, x, y, 25, 22);
  oval(rim, x, y, 24, 21);
  oval(shade, x, y, 22, 19);
  oval(glow, x, y, 20, 17);
  oval('#171337', x, y, 18, 16);
  for (let i = 0; i < 3; i++) {
    for (let j = 14; j >= 0; j--) {
      const a = frame * .14 + i * Math.PI * 2 / 3 - j * .09;
      const u = x + Math.cos(a) * (26 - j * .35), v = y + Math.sin(a) * (23 - j * .35);
      if (!j) glint(p, u, v, 4, '#ffffff');
      else box(j > 7 ? glow : rim, u - 1, v - 1, 3, 3);
    }
  }
  stamp(icon, colors, x - 13, y - 13, 2);
}

function piano({ box, oval, stamp }, pad, notes, frame) {
  const x = pad + PIANO[0].x / 2, y = pad + PIANO[0].y / 2;
  box(INK, x - 6, y - 5, 268, 54);
  box(GOLD, x - 5, y - 4, 266, 51);
  box('#562858', x - 4, y - 3, 264, 49);
  PIANO.forEach((key, i) => {
    const color = NOTES[i], down = notes & (1 << i);
    const u = pad + key.x / 2, v = y + (down ? 4 : 0);
    box(INK, u, y, 32, 44);
    box(color, u + 1, v, 30, y + 43 - v);
    box('#35104c88', u + 1, y + 35, 30, 8);
    box(down ? '#fffde5' : color, u + 1, v, 30, 36);
    box('#ffffff97', u + 1, v, 30, 2);
    box('#ffffff66', u + 1, v, 2, 34);
    stamp(DIGITS[i], NUMBER_INK, u + 5, v + 8, 4);
    const ink = '#301944aa';
    oval(ink, u + 22, v + 22, 3, 2);
    box(ink, u + 23, v + 12, 2, 10);
    box(ink, u + 25, v + 12, 3, 3);
    if (down) {
      const rise = (frame + i * 2) % 15;
      oval(color, u + 12, y - 10 - rise, 3, 2);
      box(color, u + 14, y - 18 - rise, 2, 8);
      box(color, u + 16, y - 18 - rise, 3, 2);
    }
  });
}

function constellation(p, pad, bits, frame) {
  const { box, oval, stamp } = p;
  STARS.forEach((star, i) => {
    const next = (i + 1) % STARS.length;
    const joined = (bits & (1 << i)) && (bits & (1 << next));
    const dx = (STARS[next].x - star.x) / 2, dy = (STARS[next].y - star.y) / 2;
    const count = Math.max(Math.abs(dx), Math.abs(dy));
    for (let n = 0; n < count; n += joined ? 1 : 6) {
      box(joined ? GOLD : '#a08ed6', pad + star.x / 2 + dx * n / count, pad + star.y / 2 + dy * n / count, 2, 2);
    }
  });
  STARS.forEach((star, i) => {
    const x = pad + star.x / 2, y = pad + star.y / 2, lit = bits & (1 << i);
    oval(lit ? '#f89c4366' : '#b196ff44', x, y, 17 + ((frame + i) % 4 === 0 ? 1 : 0));
    stamp(STAR, lit ? LIT : DIM, x - 13, y - 13, 2);
    glint(p, x - 5, y - 3, 1 + (frame + i) % 3, lit ? CREAM : '#dedaff');
  });
}

export function drawObservatory(graphics, state, padding) {
  const paint = fieldSurface(graphics.scene, 'observatory', (p, width, height) => {
    deck(p, width, height);
    const restore = p.copy(), pad = padding / 2;
    let beat, notes, stars, portal;
    return (frame, pianoNotes, litStars, starPortal) => {
      if (beat === frame && notes === pianoNotes && stars === litStars && portal === starPortal) return;
      beat = frame;
      notes = pianoNotes;
      stars = litStars;
      portal = starPortal;
      restore();
      PORTALS.forEach((point, i) => ring(p, pad + point.x / 2, pad + point.y / 2, beat, i));
      piano(p, pad, notes, beat);
      constellation(p, pad, stars, beat);
      if (portal) travelPortal(p, pad, beat, portal === GROVE ? FOREST : HOME);
      if (stars === ALL_STARS) {
        for (let i = 0; i < 16; i++) {
          const age = (beat + 13 * i) % 40;
          const x = (i * 173) % (width + 160) - age * 6, y = age * 8;
          for (let d = 1; d < 14; d++) {
            p.box(d < 6 ? CREAM : NOTES[i % NOTES.length], x + d * 1.5, y - d * 2, 2, 2);
          }
          glint(p, x, y, 4, '#fff6a0');
        }
      }
    };
  });
  paint(sceneryFrame(state.tick * STEP_MS, 70), state.pianoNotes, state.litStars, state.starPortal);
}
