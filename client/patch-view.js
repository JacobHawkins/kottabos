import { PATCH_COUNT, REVEAL_MS, TURN_MS, patchShape, patchSubject } from '../shared/patch.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const LEFT = 104, RIGHT = 296, Y = 130, CELL = 22;
const BRASS = '#e18e38';
const HEART = ['.hh.hh.', 'hwhhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'];
const CHECK = ['........x','.......xx','......xx.','x....xx..','xx..xx...', '.xxxx....','..xx.....'];
const CROSS = ['xx...xx','xxx.xxx','.xxxxx.','..xxx..','.xxxxx.','xxx.xxx','xx...xx'];
const clamp = x => Math.min(1, Math.max(0, x));

function hoop({ box, oval }, x, target, random) {
  // Two bent wood hoops, with brass screw clamps and stitched linen.
  oval('#522a3c88', x + 3, Y + 6, 89);
  for (const [radius, c] of [[89,INK],[87,'#974733'],[85,'#f1a254'],[83,'#ffe2a0'],
    [81,'#bd6d3b'],[79,'#522d39'],[77,target ? '#3f8e8e' : '#f2d8a1']]) oval(c, x, Y, radius);
  for (let i = 0; i < 380; i++) {
    const dx = random(150) - 75, dy = random(150) - 75;
    if (Math.hypot(dx, dy) < 74) box(target ? '#58aea5' : '#eab883', x + dx, Y + dy, 3);
  }
  for (let i = 0; i < 72; i++) {
    const a = i * Math.PI / 36;
    const u = x + 73 * Math.cos(a), v = Y + 73 * Math.sin(a);
    box(target ? '#a1eabf' : '#946056', u, v, Math.abs(Math.sin(a)) > .6 ? 3 : 1, Math.abs(Math.cos(a)) > .6 ? 3 : 1);
  }
  box(INK, x - 15, 31, 30, 9);
  box('#c67a3d', x - 14, 32, 28, 6);
  box(GOLD, x - 14, 32, 28, 3);
  for (const d of [-10, 5]) {
    box(INK, x + d, 28, 6, 17);
    box(BRASS, x + d + 1, 29, 4, 14);
    box(CREAM, x + d + 1, 30, 2, 11);
  }
}

function button(p, x, y, color) {
  p.oval(INK, x, y + 1, 9);
  p.oval(color, x, y, 8);
  p.oval('#3f214869', x, y, 6);
  p.oval(color, x, y + 1, 5);
  p.box('#ffffff99', x - 4, y - 6, 7);
  for (const dx of [-3, 1]) for (const dy of [-3, 1]) p.box(INK, x + dx, y + dy, 2, 2);
}

function worktable(p, width, height) {
  const { box, oval } = p, random = scatter(137);
  box('#612d44', 0, 0, width, height);
  for (let x = 0; x < width; x += 30) {
    box(x % 60 ? '#994f4c' : '#935046', x + 1, 0, 29, height);
    box('#c6734f', x + 2, 0, 2, height);
    for (let i = 0; i < 60; i++) box(i % 3 ? '#50203c4a' : '#e8935f52',
      x + random(27) + 2, random(height), 1, random(22) + 2);
  }
  // A blanket stitch trims the checked cloth under the hoops.
  box(INK, 6, 51, width - 12, 184);
  box('#4f426d', 7, 52, width - 14, 181);
  for (let y = 52; y < 232; y += 14) box('#aa7d974d', 7, y, width - 14, 7);
  for (let x = 7; x < width - 7; x += 14) {
    box('#ac87b14d', x, 52, 7, 181);
    for (const y of [54, 229]) box('#eca78a', x + 2, y, 9);
  }
  hoop(p, LEFT, false, random);
  hoop(p, RIGHT, true, random);
  // Cotton reels at the top and jewelled pins in the corners.
  for (const x of [121, 279]) {
    box(INK, x - 9, 4, 18, 19);
    box('#ed9761', x - 8, 5, 16, 17);
    box(x < 200 ? '#fc5481' : '#65e0ce', x - 6, 7, 12, 13);
    for (let i = 0; i < 4; i++) box('#5f284788', x - 6, 9 + i * 3, 12);
  }
  for (const x of [20, 380]) {
    oval(INK, x, 211, 12, 9);
    oval('#d63861', x, 208, 11, 9);
    for (const d of [-4, 1, 6]) {
      box('#f3efc3', x + d, 191 + d, 1, 16 - d);
      oval(d === 1 ? GOLD : '#81def0', x + d, 190 + d, 2);
    }
  }
  for (const x of [14, 326]) {
    box(INK, x, 4, 60, 21);
    box('#473350', x + 1, 5, 58, 18);
  }
  // A tailor's tape along the lower edge, clear of the players' buttons.
  box(INK, 21, 267, width - 42, 15);
  box(GOLD, 22, 268, width - 44, 12);
  for (let x = 25; x < width - 22; x += 5) box('#834342', x, 268, 1, x % 25 ? 4 : 9);
  for (const x of [16, width - 25]) {
    box(INK, x, 265, 9, 18);
    box('#e4a773', x + 1, 266, 7, 15);
    box(CREAM, x + 1, 266, 2, 14);
  }
}

function cloth({ box }, x, rows, kind, color, hole) {
  const left = x - CELL * 2.5, top = Y - CELL * 2.5;
  const filled = (i, j) => rows[j]?.[i] === '#';
  const each = fn => rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '#') fn(left + CELL * i, top + CELL * j, i, j);
  }));
  each((u, v) => box(hole ? '#fff6bc' : INK, u - 2, v - 2, CELL + 4, CELL + (hole ? 4 : 6)));
  each((u, v, i, j) => {
    if (hole) {
      box('#17233b', u, v, CELL, CELL);
      box('#212b4a', u + 2, v + 2, CELL - 4, CELL - 4);
      return;
    }
    box(color, u, v, CELL, CELL);
    box((i + j) % 2 ? '#61224c50' : '#05286333', u, v, CELL, CELL);
    if (kind === 0) {
      box('#ffecbc59', u + 8, v, 6, CELL);
      box('#ffecbc59', u, v + 8, CELL, 6);
    } else if (kind === 1) {
      for (let k = 0; k < 3; k++) {
        box('#fefdb35e', u + 4 + 5 * k, v + 5 + 2 * k, 4, 4);
        box('#49305539', u + 3 + 5 * k, v + 12 + 2 * k, 5, 2);
      }
    } else {
      box('#ebda9366', u + 5, v + 9, 12, 4);
      box('#ebda9366', u + 9, v + 5, 4, 12);
      box(CREAM, u + 10, v + 10, 2, 2);
    }
    for (const s of [-1, 1]) {
      for (let k = 2; k < CELL; k += 7) {
        const inset = s === -1 ? 2 : CELL - 3;
        if (!filled(i + s, j)) box(INK, u + inset, v + k, 1, 4);
        if (!filled(i, j + s)) box(INK, u + k, v + inset, 4);
      }
    }
  });
}

function ribbon(p, state, subject, width, now) {
  const { box, stamp } = p;
  for (let i = 0; i < 3; i++) stamp(HEART, i < subject.hearts
    ? { h: '#ff5375', w: CREAM } : { h: '#71586d', w: '#916476' }, 20 + i * 17, 8, 2);
  // Button grid on the right records the number of matched patches.
  for (let i = 0; i < PATCH_COUNT; i++) {
    const x = width - 66 + (i % 4) * 12, y = 7 + Math.floor(i / 4) * 8;
    box(i < subject.fieldScore ? '#74eeca' : '#836479', x, y, 9, 6);
    if (i < subject.fieldScore) box(CREAM, x + 2, y + 1, 4);
  }
  const fraction = state.gameStage === 'turn' ? clamp((state.stageEndsMs - now) / TURN_MS) : 0;
  box(INK, 129, 9, 142, 9);
  box(fraction < .25 ? '#ff6058' : '#ffd364', 130, 11, 140 * fraction, 5);
  for (let i = 0; i < 17; i++) box('#fff6d4aa', 132 + i * 8, 12, 4);
}

function playersRibbon(p, state, subject, width) {
  const players = Object.values(state.players).filter(q => q.participating);
  const pitch = Math.min(31, (width - 30) / players.length);
  players.forEach((q, i) => {
    const x = width / 2 + (i - (players.length - 1) / 2) * pitch;
    if (q.id === subject.id) p.oval(CREAM, x, 248, 12);
    button(p, x, 248, q.color);
    const failed = q.dingAtMs >= 0;
    if (q.patchLocked || failed) {
      p.oval(INK, x, 248, 7);
      p.stamp(failed ? CROSS : CHECK, { x: failed ? '#ff605e' : '#78ffcc' }, x - 4, 245);
    } else if (!q.alive) p.box(INK, x - 6, 247, 13, 3);
  });
}

function quilt(p, width, height) {
  const { box, oval, stamp } = p;
  worktable(p, width, height);
  const restore = p.copy();
  let last;
  return (state, now, me) => {
    const subject = patchSubject(state, me);
    const tick = Math.round(now / 25);
    if (!subject || last === tick && state.phase === 'playing') return;
    last = tick;
    restore();
    const beat = sceneryFrame(now, 120);
    const kind = state.patchKind;
    const revealing = state.gameStage === 'reveal';
    const elapsed = revealing ? clamp((now - state.stageEndsMs + REVEAL_MS) / 480) : 0;
    const matched = revealing && subject.patchLocked && subject.patchAngle === subject.patchTarget;
    const progress = matched ? elapsed * elapsed * (3 - 2 * elapsed) : 0;
    cloth(p, RIGHT, patchShape(kind, subject.patchTarget), kind, subject.color, true);
    cloth(p, LEFT + (RIGHT - LEFT) * progress, patchShape(kind, subject.patchAngle), kind, subject.color, false);
    if (revealing || subject.patchLocked) {
      const lost = revealing && !matched;
      oval(INK, 200, Y, 19);
      oval(lost ? '#b63559' : '#117f73', 200, Y, 16);
      stamp(lost ? CROSS : CHECK, { x: CREAM }, lost ? 190 : 187, Y - 10, 3);
      if (matched) {
        for (let i = 0; i < 10; i++) {
          const angle = i * Math.PI / 5;
          const x = RIGHT + Math.cos(angle) * 64, y = Y + Math.sin(angle) * 64;
          if ((beat + i) % 3 !== 1) {
            box(CREAM, x - 3, y, 7);
            box(GOLD, x, y - 3, 1, 7);
          }
        }
      }
    } else {
      const dx = beat % 4;
      // A threaded needle points from the loose fabric to its cutout.
      oval(INK, 200, Y, 17);
      box('#ffe9c0', 185 + dx, Y - 2, 20, 5);
      for (let i = 0; i < 10; i++) box(GOLD, 202 + i + dx, Y - 9 + i, 1, 19 - 2 * i);
      box('#e74949', 187 + dx, Y - 1, 5, 2);
    }
    ribbon(p, state, subject, width, now);
    playersRibbon(p, state, subject, width);
  };
}

export function drawPatch(g, state, pad, now, localId) {
  fieldSurface(g.scene, 'button-cottage', quilt)(state, now, state.players[localId]);
}
