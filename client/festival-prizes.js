import { CREAM, GOLD } from './landscape.js';
import { glint } from './festival-village.js';

const INK = '#451b3c', BRONZE = '#b74b27', SUN = '#ffe355', WHITE = '#fffedb';
const ENAMEL = { k: INK, b: BRONZE, o: '#ff9224', y: SUN, h: CREAM, w: WHITE,
  p: '#ff91ba', r: '#fc3559', d: '#b0134f', a: '#42eeee', t: '#107594', v: '#433180' };

const CROWN = [
  '.......k.......',
  '.k....kwk....k.',
  'kwk..khyok..kwk',
  '.kykkhyyokkhyk.',
  '.kwhyoaoyyhywk.',
  '..kyotwtoyyok..',
  '..kbooaoyobbk..',
  '..kwwhhhhyyyk..',
  '..kyyryyryyok..',
  '...kkkkkkkkk...',
];
const HEART = [
  '.kkk.kkk.', 'kwwrkrrrk', 'kwprrrrrk', 'kprrrrrdk', '.krrrrdk.',
  '..krrdk..', '...kdk...', '....k....',
];
const STAR = [
  '.....k.....', '....kwk....', '....kwhk...', 'kkkkywhkkkk', 'kwyyyhhyyok',
  '.kwyyyyyok.', '..khyyyok..', '..kyyyyok..', '.khyokoyok.', '.kokk.kkbk.', '.kk.....kk.',
];

// Small enamel reliefs set into the royal blue face of the medal.
const SYMBOLS = {
  fist: ['..ww.yy.hh.', '.yhhyooyyoy', '.wyyyooyooy', '.yoooooobob', 'hhbbbbbbbo.',
    'whyyyyybb..', 'oyyybbbboy.', '.oyyyyyyo..', '..oooooo...', '..hyyyyo...', '..oooooo...'],
  shield: ['.....w.....', '...wwhyy...', 'wwhyyyyyyoo', 'wyyaaaaayyo', 'wyawwtaatyo',
    'wyawataatyo', '.yaaatttyo.', '.wyaatttyo.', '..wyytyyo..', '...wyyoo...', '.....o.....'],
  heart: HEART,
  star: STAR,
  bolt: ['.....wwwwh.', '....whhhy..', '...whhyy...', '..whhyy....', '.whyyyhhhh.',
    'hyyyyyyyyo.', 'ooooyyyyo..', '...oyyyo...', '..oyyyo....', '..yyo......', '.yo........'],
  flame: ['.....h.....', '....hyo....', '....yyo....', '..y.oyyo...', '.yyooyyoy..',
    '.yooyhyooy.', 'yooyhhhyoo.', 'yooyhwhyyo.', '.ooyhwhyo..', '..rohyyo...', '...orro....'],
  gem: ['..wwwwwww..', '.waaahaaaa.', 'whahhahhaat', 'wwwwwwwaaht', '.aahhaaatt.',
    '..athaatt..', '...ataat...', '....tat....', '.....t.....'],
  wing: ['.........ww', '......wwwhw', '....wwwhhh.', '..wwwwh.ww.', '.wwhhwwhh..',
    '.wahh...wh.', 'whawwwhhh..', 'wha...hh...', 'ahwhhha....', 'ahaaaa.....', 'a..........'],
  crown: CROWN,
  medal: ['rrr.....aaa', '.rrr...aaa.', '..rrr.aaa..', '...rrraa...', '...whhyo...',
    '..whyyyyo..', '..hywhhyo..', '..hyhhoyo..', '..yyyyyyo..', '...yoooo...'],
};

export function heart(p, x, y, size = 1) {
  p.stamp(HEART, ENAMEL, x - 4 * size, y - 4 * size, size);
}

export function crown(p, x, bottom, size) {
  p.stamp(CROWN, ENAMEL, x - 7 * size, bottom - 10 * size, size);
}

export function medallion(p, x, y, size) {
  p.stamp(['r...a', '.r.a.', '.kyk.', 'kwyyk', 'khyok', '.kbk.'], ENAMEL, x - 2 * size, y - 3 * size, size);
}

const shadow = Object.fromEntries(Object.keys(ENAMEL).map(k => [k, '#211441']));

function relief(p, symbol, x, y, size) {
  const u = x - Math.floor(symbol[0].length * size / 2), v = y - Math.floor(symbol.length * size / 2);
  p.stamp(symbol, shadow, u, v + size, size);
  p.stamp(symbol, ENAMEL, u, v, size);
}

// Each flight feather has a bright spine and a lavender underside.
function wings({ box }, y, spread, lift) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const length = spread - 5 * i;
      for (let j = length; j >= 0; j--) {
        const t = j / length, x = 192 + s * (12 + j);
        const v = y + i * 4 - t * (5 + lift) - t * t * (7 - i);
        const h = Math.round(4 * (1 - t ** 3));
        box('#39255e', x, v - 1, 1, h + 5);
        box('#7e77cd', x, v, 1, h + 3);
        box('#a5cdff', x, v, 1, h + 2);
        box(i ? '#e0f4ff' : WHITE, x, v, 1, h);
        box(WHITE, x, v, 1, 2);
      }
    }
  }
}

function ribbons({ box }, y, team) {
  const [dark, mid, light] = team ? ['#115477', '#00b89f', '#47ffe2'] : ['#841542', '#ec234a', '#ff6972'];
  for (const s of [-1, 1]) {
    for (let d = 0; d < 24; d++) {
      const x = 192 + s * (12 + d);
      const v = y + 3 + d * .55 + Math.sin(.26 * d) * 3;
      if (d < 19) {
        box(INK, x, v, 1, 12);
        box(dark, x, v + 1, 1, 10);
        box(mid, x, v + 2, 1, 7);
        box(light, x, v + 2, 1, 2);
        box(GOLD, x, v + 9);
      } else {
        const h = 24 - d;
        box(INK, x, v, 1, h + 1);
        box(mid, x, v + 1, 1, h);
        box(INK, x, v + 11 - h, 1, h + 1);
        box(GOLD, x, v + 10);
        box(dark, x, v + 12 - h, 1, h - 1);
      }
    }
  }
}

function medal(p, icon, y) {
  const { oval, box } = p;
  ribbons(p, y, false);
  for (const [r, shade, dy] of [[22, INK, 2], [21, BRONZE, 2], [21, SUN, 0], [20, WHITE, -1],
    [19, GOLD, 0], [17, BRONZE, 0], [16, INK, 0], [15, '#352976', 0], [14, '#42419b', 1]]) {
    oval(shade, 192, y + dy, r);
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    box(i % 3 ? CREAM : BRONZE, 191 + 18.5 * Math.cos(a), y - 1 + 18.5 * Math.sin(a), 2, 2);
  }
  relief(p, SYMBOLS[icon] || STAR, 192, y - 1, 2);
}

function trophy(p, team, y) {
  const { box, oval } = p;
  ribbons(p, y, team);
  for (const s of [-1, 1]) {
    const x = 192 + s * 17;
    for (const [r, shade] of [[10, INK], [9, GOLD], [8, CREAM], [7, '#e67220'], [6, INK], [5, '#533275']]) {
      oval(shade, x, y - 7, r, r + 1);
    }
    oval(INK, x + 4 * s, y + 2, 4);
    oval(GOLD, x + 4 * s, y + 1, 3);
    oval(WHITE, x + 4 * s, y, 1);
  }
  // Gold stem, bevelled base and a fluted bowl with fixed reflections.
  box(INK, 186, y + 5, 13, 14);
  box(BRONZE, 187, y + 6, 11, 13);
  box(GOLD, 188, y + 6, 7, 13);
  box(WHITE, 189, y + 6, 2, 13);
  for (const [dy, r, c] of [[12, 8, INK], [13, 7, SUN], [15, 10, INK], [16, 9, GOLD],
    [18, 14, INK], [19, 13, '#984133'], [21, 13, '#662344'], [23, 15, INK], [24, 14, GOLD]]) {
    box(c, 192 - r, y + dy, 2 * r + 1, 3);
  }
  box(INK, 177, y + 26, 31, 2);
  box(SUN, 185, y + 20, 15, 3);
  box(WHITE, 186, y + 20, 4, 2);
  for (let d = 0; d < 28; d++) {
    const r = 17 - Math.floor(13 * (d / 27) ** 3.6), v = y - 17 + d;
    box(INK, 191 - r, v, 2 * r + 3, 3);
    box(BRONZE, 192 - r, v, 2 * r + 1);
    box('#ff9623', 193 - r, v, r * 1.77);
    box(d > 21 ? GOLD : SUN, 194 - r, v, r * 1.4);
    box(d < 20 ? WHITE : CREAM, 195 - r, v, Math.max(1, r / 5));
    box(GOLD, 190 + r, v, 2);
  }
  box(INK, 172, y - 22, 41, 7);
  box(BRONZE, 173, y - 21, 39, 5);
  box(GOLD, 173, y - 21, 39, 3);
  box(WHITE, 174, y - 21, 33);
  box(WHITE, 178, y - 20, 5, 2);
  oval(BRONZE, 192, y - 4, 11);
  oval(INK, 192, y - 5, 10);
  oval(team ? '#126769' : '#a01c49', 192, y - 5, 9);
  relief(p, team ? HEART : STAR, 192, y - 5, team ? 2 : 1);
}

export function prize(p, step, award, team, time, progress) {
  if (progress <= 0) return;
  const y = 37 + Math.round(2 * Math.sin(time / 330) - 88 * (1 - progress) ** 2);
  const { oval, box } = p;
  for (const r of [52, 45, 38, 32, 27]) oval(team ? '#4affd519' : '#ff964b16', 192, y, r, r - 5);
  // Glowing spokes turn behind the prize, independent of its slow bob.
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12 + time * .00022, dx = Math.cos(a), dy = Math.sin(a);
    const length = i % 2 ? 33 : 41;
    for (let j = 19; j < length; j += 2) {
      const width = j < length - 7 ? 3 : 2;
      box(team ? '#90fff72e' : '#fff57933', 191 + dx * j, y - 1 + dy * j, width, width);
    }
  }
  wings(p, y - 4, step && !award ? 39 : 34, 4 * Math.sin(time / 230));
  if (!step) relief(p, STAR, 192, y, 4);
  else if (award) medal(p, award.icon, y);
  else trophy(p, team, y);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 + time * .0005;
    const r = Math.round(1.7 + 1.5 * Math.sin(time / 155 + i * 2));
    if (r) glint(p, 192 + 40 * Math.cos(a), y + 29 * Math.sin(a), SUN, r);
  }
  glint(p, 178, y - 17, WHITE, 2 + Math.round(Math.sin(time / 130) * 2));
}
