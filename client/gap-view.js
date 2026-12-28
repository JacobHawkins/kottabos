import { PLAYER_COLORS } from '../shared/constants.js';
import { bridgeLife, bridged, cue, CROSSINGS, JUMP_CLOSE, jumping, jumpWindow, lanes, TERRAIN } from '../shared/gap.js';
import { fieldSurface, sceneryFrame, scatter } from './field-surface.js';
import { CREAM, GOLD, INK, ridge } from './landscape.js';

const RUNNER = 82, SPEED = .089, AQUA = '#67f8ff', CORAL = '#ff6d83', MINT = '#6cfdbb';
const clamp = t => Math.max(0, Math.min(1, t));
const star = ['..x..','..x..','xxxxx','..x..','..x..'];

// Moonlit aqueducts. Each ribbon of glass water is a separate sky island,
// so the horizon and the plunging falls remain visible through either gap.
function sky(p, w, h) {
  const { box, oval } = p, random = scatter(581);
  const bands = ['#232151','#392969','#533b8e','#7353b1','#a362b2','#ce7cbd','#f4a3c0','#ffc6bb'];
  bands.forEach((c, i) => box(c, 0, i * 22, w, h - i * 22));
  for (let i = 0; i < 150; i++) box(i % 5 ? '#8e99dc' : CREAM, random(w), random(124));
  for (let x = 0; x < w; x += 2) {
    const y = 15 + 11 * Math.sin(x / 31) + Math.sin(x / 17) * 6;
    box('#74c9dd3d', x, 0, 2, y + 7 + random(9));
    box('#70fee953', x, y + 4, 2, random(14) + 6);
    box('#74f6ee84', x, y + 15, 2, 2);
  }
  oval('#98c6fb55', 126, 48, 31);
  oval('#ffeeca', 126, 48, 24);
  oval('#a3e5ef', 126, 46, 23);
  oval('#f7ffef', 123, 43, 21);
  for (const [x,y,r] of [[114,34,4],[132,31,3],[126,49,5],[113,47,2],[116,54,2]]) oval('#d4f3f0', x, y, r);
  for (let i = 0; i < 17; i++) {
    const x = random(w), y = 43 + random(97);
    oval('#f0a8d0', x, y, 17 + random(23), 3);
    oval('#ffcdcb', x + 4, y - 3, random(12) + 8, 4);
    box('#ffddc4', x - 8, y - 6, 15);
  }
  ridge(p, w, 172, 63, ['#69539a','#7959a9','#aa85cd'], 180);
  ridge(p, w, 208, 76, ['#393b80','#565695','#a671c2'], 234);
  for (const [x, y, r] of [[14, 64, 33], [162, 51, 15], [267, 79, 24], [328, 50, 16],
    [101, 157, 19], [313, 151, 31], [43, 133, 20]]) {
    for (let d = -r; d < r; d += 3) {
      const size = (r - Math.abs(d)) * .65 + random(7);
      box('#352966', x + d, y, 3, size + 6);
      box('#484790', x + d, y, 2, size + 2);
      box('#357897', x + d, y, 3, 6);
      box('#60cbc1', x + d, y, 3, 2);
      if (random(4)) continue;
      const v = y - 6 - random(10);
      box('#344486', x + d, v, 5, y - v);
      box('#7fa1d3', x + d, v, 2, y - v);
      box('#ce98d4', x + d - 2, v - 3, 9, 4);
      box('#ecbad6', x + d, v - 7, 5, 4);
    }
    box('#4a80bf', x - 4, y, 9, h - y);
    box('#77c9dc', x - 3, y, 5, h - y);
    box('#d1ffdd', x - 3, y, 2, h - y);
  }
}

function cascades({ box, oval, stamp }, w, beat) {
  for (const [x, y] of [[14, 64],[162, 51],[267, 79],[328, 50],[101,157],[313,151],[43,133]]) {
    for (let k = 0; k < 4; k++) {
      box('#d9ffff', x + k - 2, y + (beat * 4 + k * 29) % 92, 1, 11);
      oval('#bfffff', x + k * 3 - 6, y + (beat + k) % 2, 2, 1);
    }
  }
  for (let j = 0; j < 13; j++) {
    const x = (j * 51 + beat) % w;
    const y = (j * 79) % 184;
    if ((j + beat) % 6 === 0) stamp(star, { x: CREAM }, x - 2, y - 2);
    else box(AQUA, x, y);
  }
}

// Tiles scroll with the lip, leaving hard edges at the jump and landing.
// Half arches and carved stones make the two running decks easy to separate.
function deck(p, start, end, y, travel) {
  const { box } = p;
  const left = Math.max(-1, start), right = Math.min(337, end), length = right - left;
  if (length < 1) return;
  box(INK, left, y, length, 17);
  box('#5e427e', left, y + 4, length, 10);
  for (let x = left - ((left + travel + 44) % 44); x < right; x += 44) {
    if (x + 10 >= left && x + 29 < right) {
      box(INK, x + 10, y + 13, 20, 15);
      box('#795090', x + 12, y + 14, 16, 12);
      box('#394573', x + 19, y + 15, 9, 12);
      box(INK, x + 13, y + 27, 14, 4);
      box('#ba87ad', x + 14, y + 28, 12);
      box('#966578', x + 11, y + 18, 16, 2);
      p.oval(INK, x + 20, y + 16, 5);
      p.oval('#489ace', x + 20, y + 16, 4);
      box(AQUA, x + 19, y + 13, 2, 4);
    }
    for (const d of [0, 22]) {
      const u = Math.max(x + d, left), v = Math.min(x + d + 21, right);
      if (v - u < 2) continue;
      box('#976399', u, y + 4, v - u, 8);
      box('#bd86aa', u, y + 4, v - u, 3);
      box('#693d73', u, y + 11, v - u, 2);
    }
  }
  box('#3c9cbd', left, y, length, 5);
  box('#7fead2', left, y, length, 3);
  box('#edffd8', left, y, length);
}

function bridge(p, gap, x, y, now) {
  const { box, oval } = p;
  const time = gap.power < 0 ? -1 : now - gap.power;
  const length = bridgeLife(gap), active = time >= 0 && time <= length;
  const tint = gap.kind === 'crumble' ? CORAL : AQUA;
  for (let i = 0; i < 9; i++) {
    const u = x - 4 + i * 8;
    if (!active) {
      if (time > length && time - length < 320) {
        const v = y + (time - length) ** 2 * .0004 + i % 3;
        box('#ff6288', u, v, 6, 3);
        box('#ffab70', u + 1, v + 5, 2, 3);
      } else {
        box(INK, u, y, 6, 3);
        box(tint, u + 1, y, 4, 2);
      }
      continue;
    }
    const v = y - (1 - clamp((time - i * 8) / 100)) * 8;
    box(INK, u, v, 9, 10);
    box(bridged(gap) ? '#168f9d' : '#9b477a', u + 1, v + 1, 7, 7);
    box(tint, u + 1, v + 1, 7, 4);
    box(CREAM, u + 2, v + 1, 5);
    if (gap.kind === 'crumble') box(INK, u + i % 4 + 1, v + 3, 2, i % 4 + 2);
    if (time < 320) oval(CREAM, u + 4, y - time / 22 - Math.cos(i) * 4, 1);
  }
  if (active) {
    box(INK, x - 2, y + 13, 67, 6);
    box(bridged(gap) ? MINT : CORAL, x, y + 15, 63 * (1 - time / length), 2);
  }
}

function landing(gap, now) {
  const left = Math.max(0, gap.due - now);
  return gap.kind === 'lift' ? Math.sin(Math.min(left, 1400) * Math.PI / 1400) * 14 : 0;
}

function roadway(p, runner, gap, now, y, upper, beat) {
  const { box, text, oval } = p;
  const left = gap.due - now, won = gap.kind === 'finish';
  const start = won ? 360 : RUNNER + (left - JUMP_CLOSE) * SPEED;
  const touch = RUNNER + left * SPEED;
  const travel = now * SPEED;
  const old = now - runner.actionAtMs;
  let from = -1;
  if (old < 1050) {
    const prev = RUNNER - old * SPEED;
    deck(p, -1, prev - JUMP_CLOSE * SPEED, y, travel);
    bridge(p, { kind: 'stone', power: runner.actionAtMs - 550, due: runner.actionAtMs }, prev, y, now);
    from = prev + 67;
  }
  deck(p, from, start, y, travel);
  if (won) {
    for (let j = 0; j < 2; j++) {
      const x = 165 + 80 * j;
      box(INK, x, y - 51, 4, 52);
      oval(GOLD, x + 1, y - 55, 4);
      for (let n = 0; n < 24; n++) box(n % 2 ? INK : CREAM,
        x + 3 + n % 6 * 4, y - 48 + Math.floor(n / 6) * 4 + Math.sin(n + beat), 4, 4);
    }
    return;
  }
  const lift = landing(gap, now);
  if (touch < 338) {
    deck(p, touch + 67, 337, y, travel);
    bridge(p, gap, touch, y + lift, now);
    if (gap.kind === 'lift') {
      box(INK, touch + 60, y - 9, 6, 31);
      box('#cf74cb', touch + 62, y - 8, 2, 29);
    }
  }
  if (start < 338) {
    const ready = cue(gap, runner, upper, now) === 'now';
    box(GOLD, start - 11, y - 1, 11, 7);
    box('#a54453', start - 11, y + 6, 11, 3);
    const u = upper ? start - 6 : touch + 11;
    const v = y - 15 + beat % 3 + (upper ? 0 : lift);
    oval(INK, u, v, 10);
    oval(ready ? MINT : upper ? GOLD : AQUA, u, v, 8);
    text(upper ? '↑' : '→', u, v, INK, 2);
  }
}

function runnerSprite(p, ctx, heroes, runner, gap, now, y, upper, beat) {
  const { box, oval, stamp } = p;
  const won = gap.kind === 'finish';
  const splash = runner.dingAtMs < 0 ? 9999 : now - runner.dingAtMs;
  const fall = splash < 780;
  const age = now - runner.jumpedAtMs;
  const flight = jumping(gap, runner) ? gap.due - runner.jumpedAtMs : 800;
  const airborne = runner.jumpedAtMs >= 0 && age < flight;
  const jump = airborne ? 31 * Math.sin(Math.PI * clamp(age / flight)) : 0;
  const lift = fall ? -21 * Math.sin(Math.PI * splash / 780) : jump;
  const x = RUNNER + (won ? clamp((now - runner.actionAtMs) / 600) * 92 : 0);
  const row = won ? 44 + beat % 2 : fall ? 34 + beat % 2 : airborne ? 32 + Number(age > flight / 2)
    : 24 + [2, 0, 3, 0][beat % 4];
  oval(INK, x, y, 15, 4);
  oval(upper ? CREAM : runner.color, x, y, 13, 3);
  const seat = Math.max(0, PLAYER_COLORS.indexOf(runner.color));
  ctx.drawImage(heroes, seat * 24, row * 24, 24, 24, Math.round(x - 24), Math.round(y - lift - 44), 48, 48);
  if (fall) {
    for (let j = 0; j < 18; j++) {
      const t = splash / 780;
      const u = x + (j % 2 ? -1 : 1) * (5 + j * 3 * t);
      const v = y + 11 - (20 + j) * Math.sin(t * Math.PI);
      oval(j % 2 ? AQUA : '#ffffff', u, v, 2, 3);
    }
  } else if (now - runner.actionAtMs < 480) {
    for (let j = 0; j < 6; j++) {
      const t = (now - runner.actionAtMs) / 480;
      stamp(star, { x: MINT }, x + (j % 2 ? 1 : -1) * (9 + 4 * j), y - 24 * t - j * 4);
    }
  } else if (!airborne && !won) {
    for (let i = 0; i < 6; i++) {
      const j = (i + beat) % 6;
      box(j > 2 ? runner.color : CREAM, x - 12 - j * 4, y - 1 - i % 3 * 3, 4, 2);
    }
  }
}
function placards(p, runner, gap, now, y, upper, pad, watching) {
  const { box, text, oval } = p;
  const color = upper ? GOLD : AQUA;
  const marker = cue(gap, runner, upper, now);
  const done = marker === 'finish', active = marker === 'now';
  const key = pad ? upper ? 'A' : 'B' : upper ? '1' : '2';
  const late = marker === 'late' || marker === 'early';
  const label = done ? 'HOME!' : marker === 'set' ? 'SET!' : late ? marker.toUpperCase()
    : upper ? 'JUMP' : 'BRIDGE';
  const tint = done || marker === 'set' || active ? MINT : late ? CORAL : color;
  const line = y - 64;
  box(INK, 6, line - 14, 49, 33);
  box(runner.color, 8, line - 12, 45, 16);
  text(upper && !watching ? 'YOU' : 'PAL', 31, line - 4, INK, 2);
  text(runner.fieldScore + '/' + CROSSINGS, 31, line + 11, CREAM);
  box(INK, 192, line - 15, 138, 34);
  box(tint, 194, line - 13, 134, 23);
  if (!active) box(INK, 195, line - 12, 132, 21);
  if (!watching && !late && !done && marker !== 'set') {
    oval(active ? INK : color, 209, line - 2, 10);
    text(key, 209, line - 2, active ? MINT : INK, 2);
  }
  const paint = active ? INK : tint;
  text(label + (active ? '!' : ''), 267, line - 1, paint, 2);
  if (done) return;
  // The pip enters the mint section as the cue lights. The underlying
  // travel distance is measured to launch for the top lane and to bridge
  // touchdown for the bottom lane.
  const contact = upper ? JUMP_CLOSE : 0;
  const open = (upper ? jumpWindow(gap) : bridgeLife(gap)) - contact - 60;
  const ratio = clamp((gap.due - now - contact) / 2700);
  box('#694772', 194, line + 12, 134, 5);
  box(MINT, 194, line + 12, 134 * open / 2700, 5);
  box(CREAM, 194 + ratio * 130, line + 10, 4, 9);
  if (!upper && (gap.kind === 'crumble' || gap.kind === 'lift')) {
    box(INK, 219, line + 19, 83, 12);
    text(gap.kind === 'crumble' ? 'CRUMBLING' : 'MOVING DOCK', 261, line + 25, gap.kind === 'crumble' ? CORAL : AQUA);
  }
}

function waterfalls(p, w, h) {
  sky(p, w, h);
  const restore = p.copy();
  const { box, text, oval } = p;
  return (state, now, me, pad, ctx, heroes) => {
    restore();
    const { upper, lead, lower, next } = lanes(state, me);
    const beat = sceneryFrame(now, 105);
    cascades(p, w, beat);
    ctx.imageSmoothingEnabled = false;
    for (const [runner, row, y, own] of [[lead, upper, 86, true], [next, lower, 190, false]]) {
      if (!row || !runner) continue;
      roadway(p, runner, row, now, y, own, beat);
      runnerSprite(p, ctx, heroes, runner, row, now, y, own, beat);
      placards(p, runner, row, now, y, own, pad, !me?.participating);
    }
    if (lower && lower.power >= 0 && now - lower.power < 350) {
      const shift = (now - lower.power) / 350;
      for (let i = 0; i < 13; i++) {
        const t = clamp(shift - .03 * i);
        const x = RUNNER + (25 + (lower.due - now) * SPEED) * t;
        const y = 72 + 110 * t - 28 * Math.sin(Math.PI * t);
        oval(i < 3 ? CREAM : AQUA, x, y, 3 - Math.floor(i / 5));
      }
    }
    box(INK, 0, 218, w, h - 218);
    box('#9174b3', 0, 218, w);
    text('TEAM', 29, 229, CREAM, 2);
    for (let i = 0; i < CROSSINGS; i++) {
      const x = 60 + i * 22;
      const n = i < state.team.done;
      box(n ? MINT : '#645995', x, 225, 19, 10);
      box(n ? '#c7ffdb' : '#8675ad', x, 225, 19, 2);
      if (TERRAIN[i] !== 'stone') box(TERRAIN[i] === 'lift' ? AQUA : CORAL, x, 233, 19, 2);
    }
  };
}

export function draw(g, state, pad, now, localId, overlay, usingPad) {
  const paint = fieldSurface(g.scene, 'skybreak-falls', waterfalls);
  paint(state, now, state.players[localId], usingPad, g.scene.fieldUnderlay.texture.context,
    g.scene.textures.get('heroes').getSourceImage());
}
