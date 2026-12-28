import {
  FLOOR, GUARDIAN, IMPACT_MS, REVIVE_MS, REVIVE_RANGE, SHIELD_MS, WAVE_MS, required, waveY,
} from '../shared/sender.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';
import { pose } from './crew.js';

const TAU = 2 * Math.PI;
const night = '#12132f', mint = '#6effe8', rose = '#ff6080';
const jade = ['#142340', '#25465d', '#337778', '#55ac9a', '#9cdbc0'];
const brass = ['#351839', '#813742', '#d9773c', '#ffc549', '#fff39f'];
const slate = ['#171639', '#3e3455', '#66527c', '#947fa1', '#d9bdad'];

// Masonry with a square bevel and clipped corners. The guardian's blocks
// separate along these joints as the idol breaks.
function stone({ box }, x, y, w, h, colors = jade) {
  const [edge, shade, face, rim, light] = colors;
  box(edge, x + 2, y, w - 4, h);
  box(edge, x, y + 2, w, h - 4);
  box(shade, x + 1, y + 2, w - 2, h - 4);
  box(face, x + 2, y + 1, w - 5, h - 5);
  box(rim, x + 2, y + 2, 2, h - 7);
  box(rim, x + 3, y + 1, w - 6, 2);
  box(light, x + 3, y + 1, Math.ceil(w / 3));
  box(light, x + 2, y + 2, 1, 2);
  box(shade, x + w - 5, y + h - 5, 2, 2);
}

function diamond({ box }, x, y, r, tint) {
  for (let j = -r; j <= r; j++) {
    const half = r - Math.abs(j);
    box(tint, x - half, y + j, half * 2 + 1);
  }
}

function temple(p, w, h, pad) {
  const { box, oval, copy } = p, random = scatter(974);
  const ground = pad + FLOOR / 2;
  box(night, 0, 0, w, h);
  // Backlit waterfalls and ruined ziggurats against a violet dusk.
  for (let j = 0; j < 6; j++) {
    box(['#291847', '#422258', '#60336e', '#975484', '#e77273', '#ffb974'][j], 0, 14 * j, w, 14);
  }
  for (let i = 0; i < 90; i++) {
    const x = random(w), y = random(68);
    if (i % 5 === 0) box('#ffad8355', x, y, 10 + random(43), 2);
    else box(CREAM, x, y);
  }
  for (let i = -1; i < 12; i++) {
    const y = 30 + random(30);
    for (let j = 0; j < 7; j++) {
      box(i % 2 ? '#562962' : '#70376b', i * 33 - j * 4, y + j * 5, 12 + 8 * j, 5);
    }
  }
  box('#242348', 0, 65, w, 32);
  for (let j = 0; j < 13; j++) {
    box('#342852', j * 30 - 18, 59, 28, 30);
    box('#945777', j * 30 - 18, 59, 28);
    box('#241f43', j * 30 - 18, 63, 29, 3);
  }
  for (const d of [-1, 1]) {
    for (const offset of [51, 133]) {
      const x = w / 2 + d * offset;
      const top = offset === 51 ? 16 : 8;
      stone(p, x - 10, top + 11, 20, 67, slate);
      stone(p, x - 14, top + 4, 28, 13, brass);
      stone(p, x - 9, top, 18, 10, slate);
      for (let j = 0; j < 4; j++) {
        diamond(p, x, top + 25 + 12 * j, 5, night);
        diamond(p, x, top + 25 + 12 * j, 2, GOLD);
      }
    }
    for (const offset of [16, 34, 149]) {
      const x = w / 2 + d * offset;
      box('#4974b3', x - 7, 61, 15, 28);
      box('#5be7e0', x - 4, 61, 5, 28);
      box('#ddfff2', x - 3, 61, 2, 28);
      box('#54d9e8', x + 3, 61, 2, 28);
      for (let k = -6; k < 7; k += 4) oval('#bcffe8', x + k, 84 + random(3), 5, random(4) + 2);
    }
  }
  // Dark indigo tiles keep the ember lanes and bright shields readable.
  for (let y = ground; y < h; y += 16) {
    for (let x = pad - 24; x < w; x += 24) {
      box(['#303054', '#32335d', '#373661'][random(3)], x, y, 23, 15);
      box('#554673', x + 1, y, 21);
      box('#484271', x, y + 1, 1, 12);
      for (let k = 0; k < 4; k++) box('#434170', x + 3 + random(16), y + 2 + random(12), 2);
    }
  }
  for (const y of [ground - 6, h - pad + 1]) {
    box('#171632', pad - 10, y, 308, 7);
    box('#c27048', pad - 10, y + 1, 308);
    box('#ffbb68', pad - 10, y + 4, 308);
    for (let x = pad; x <= w - pad; x += 12) diamond(p, x, y + 3, 2, '#fea155');
  }
  for (const x of [pad - 11, w - pad + 1]) {
    for (let y = ground - 6; y < h - pad; y += 18) {
      stone(p, x, y, 11, 17, slate);
      diamond(p, x + 5, y + 8, 3, night);
      diamond(p, x + 5, y + 8, 1, mint);
    }
  }
  const cx = w / 2, cy = ground + 64;
  for (const [rx, color] of [[93, '#645279'], [91, '#28254c'], [84, '#91617e'], [82, '#352c5a']]) {
    oval(color, cx, cy, rx, rx * .58);
  }
  for (let i = 0; i < 20; i++) {
    const a = i * TAU / 20;
    diamond(p, cx + 88 * Math.cos(a), cy + 51 * Math.sin(a), 2, '#bf8079');
    for (let r = 15; r <= (i % 5 === 0 ? 76 : 49); r++) {
      const dx = Math.cos(a), dy = Math.sin(a), span = .11 * (76 - r);
      for (let j = -span; j < span; j++) {
        box(j < 0 ? '#524071' : '#43355f', cx + r * dx - j * dy, cy + (r * dy + j * dx) * .58, 2, 2);
      }
    }
  }
  for (const [r, color] of [[29, '#865577'], [27, '#332954'], [19, '#69517c'], [15, '#342f59']]) {
    diamond(p, cx, cy, r, color);
  }
  for (const x of [14, w - 14]) {
    for (const y of [93, 218]) {
      stone(p, x - 10, y - 6, 20, 14, jade);
      stone(p, x - 11, y - 12, 22, 11, brass);
    }
  }
  const restore = copy();
  return (beat, enraged) => {
    restore();
    const fire = enraged ? ['#ff2858', '#ff7e3a', '#ffeb67'] : ['#5479fe', '#29ecd8', '#affff4'];
    for (const x of [14, w - 14]) {
      for (const y of [93, 218]) {
        const flame = Math.round(2 * Math.sin(x + y + beat));
        oval(fire[1] + '30', x, y - 17, 13, 15);
        fire.forEach((color, j) => oval(color, x + (j ? 0 : flame), y - 17 + j, 6 - 2 * j, 10 - 3 * j + flame));
        for (let i = 0; i < 5; i++) {
          const t = (beat * 2 + i * 13 + x) % 30;
          box(fire[i % 3], x + 6 * Math.cos(t + i), y - 16 - t, 2, 2);
        }
      }
    }
    for (const d of [-1, 1]) {
      for (const offset of [16, 34, 149]) {
        for (let j = 0; j < 3; j++) {
          box('#baffea', cx + d * offset - 6 + j * 5, 62 + (beat * 3 + j * 7) % 19, 1, 3);
        }
      }
    }
  };
}

function titan(p, x, y, beat, state, now) {
  const { box, oval } = p;
  const stage = state.gameStage, angry = state.team.done >= 5;
  const shattered = stage === 'rubble', struck = stage === 'impact' || shattered;
  const fall = shattered ? Math.min(1, Math.max(0, 1 - (state.stageEndsMs - now) / 1600)) : 0;
  const sinceHit = IMPACT_MS - state.stageEndsMs + now;
  if (struck && sinceHit < 450) x += Math.sin(beat * 7) * 4;
  const eye = struck ? '#ffffff' : angry ? '#ff533b' : mint;
  const gem = angry ? '#e92c56' : '#1770ac';
  // A sun disk with twelve moving rays behind a floating stone mask.
  for (const [r, color] of [[45, night], [43, '#994450'], [41, GOLD], [40, '#6c324f'], [34, '#311c45']]) {
    oval(color, x, y, r);
  }
  for (let i = 0; i < 12; i++) {
    const a = beat * .022 + i * TAU / 12;
    const dx = Math.cos(a), dy = Math.sin(a);
    for (const [offset, width, color] of [[40, 8, night], [40, 6, GOLD], [40, 4, '#9f3e45'], [40, 2, eye]]) {
      diamond(p, x + dx * offset, y + dy * offset, width, color);
    }
  }
  y += Math.round(Math.sin(beat * .36) * 2) + 14 * fall;
  for (const d of [-1, 1]) {
    const u = x + fall * d * 37, v = y + fall * 16;
    // Winged ears, cheek plates and four square-cut feathers.
    for (let j = 0; j < 4; j++) {
      const tx = u + d * (37 + j * 5), ty = v + 9 - j * 7;
      stone(p, tx - 14, ty - 6, 28, 12, j % 2 ? brass : jade);
      box('#fff287', tx - 8, ty - 3, 16, 2);
    }
    stone(p, u + d * 31 - 9, v - 13, 18, 38, brass);
    for (const [r, color] of [[9, night], [7, GOLD], [6, gem], [3, eye]]) {
      diamond(p, u + d * 33, v + 4, r, color);
    }
    stone(p, u + d * 21 - 9, v, 18, 26, jade);
    stone(p, u + d * 18 - 8, v + 12, 16, 16, jade);
    box('#132741', u + d * 22 - 2, v + 9, 4, 12);
    box(eye, u + d * 22 - 1, v + 9, 2, 10);
  }
  stone(p, x - 28, y - 23, 56, 36);
  stone(p, x - 19, y + 6 + 20 * fall, 38, 26);
  const mouth = y + 15 + 20 * fall;
  box(night, x - 14, mouth - 4, 28, 11);
  for (let i = 0; i < 5; i++) {
    box(struck ? CREAM : '#9ec2a8', x - 12 + i * 5, mouth - 3, 4, struck ? 2 : 4);
    box('#628887', x - 12 + i * 5, mouth + 4, 4, 2);
  }
  box(eye, x - 8, mouth + 2, 16, 1);
  for (const d of [-1, 1]) {
    const u = x + d * 15;
    oval(night, u, y, 12, 10);
    if (struck) {
      for (let i = -5; i <= 5; i++) box(eye, u + i, y + Math.abs(i) - 3, 2, 3);
    } else {
      oval(gem, u, y, 9, 7);
      oval(eye, u, y, 7, 5);
      box('#fffce7', u - 2, y - 2, 4, 7);
    }
    for (let j = 0; j < 12; j++) {
      const tx = x + d * (5 + j * 2) - 2, ty = y - 10 - Math.floor(j * (angry ? .8 : .5));
      box(night, tx, ty, 4, 10);
      box('#cc703a', tx, ty, 4, 7);
      box(GOLD, tx, ty, 4, 4);
      box(CREAM, tx, ty, 4);
    }
  }
  stone(p, x - 6, y - 10, 12, 22);
  stone(p, x - 32, y - 31 - fall * 20, 64, 13, brass);
  stone(p, x - 18, y - 34 - fall * 20, 36, 13, jade);
  for (const [r, color] of [[13, night], [11, GOLD], [9, gem], [6, eye], [3, '#ffffff']]) {
    diamond(p, x, y - 19 - fall * 15, r, color);
  }
  if (state.team.done >= 2) {
    for (let j = 0; j < state.team.done; j++) {
      const u = x + (j % 2 ? 1 : -1) * (14 + (j * 13) % 11);
      const v = y + (j % 3 ? 10 : -24);
      for (let i = 0; i < 9; i++) {
        box(night, u + Math.floor(i / 3) - i % 3, v + i, 2);
      }
    }
  }
  if (struck) {
    for (let i = 0; i < 40; i++) {
      const t = ((beat + i) % 13) / 13, angle = TAU * i / 40;
      const r = (shattered ? 142 : 76) * t;
      const u = x + Math.cos(angle) * r, v = y + Math.sin(angle) * r + fall * t * t * 65;
      diamond(p, u, v, 4 - Math.floor(t * 4), i % 2 === 0 ? CREAM : eye);
    }
  }
}

function fist(p, x, y, side, angry) {
  const { box } = p;
  stone(p, x - 15, y - 25, 30, 24);
  stone(p, x - 18, y - 28, 36, 12, brass);
  stone(p, x - 21, y - 17, 42, 29);
  for (let i = 0; i < 4; i++) {
    const u = x - 21 + i * 10, v = y - 6 + (i === 0 || i === 3 ? -2 : 0);
    stone(p, u, v, 12, 23);
    box(jade[0], u + 3, v + 7, 6, 3);
    box(jade[3], u + 3, v + 10, 6, 2);
  }
  stone(p, x - side * 16 - 7, y - 11, 16, 17);
  diamond(p, x, y - 13, 7, night);
  diamond(p, x, y - 13, 5, GOLD);
  diamond(p, x, y - 13, 3, angry ? '#ff4462' : mint);
}

function lane(p, slam, pad, now, beat) {
  const { box, text } = p;
  const left = pad + Math.max(0, slam.x - slam.power) / 2;
  const right = pad + Math.min(576, slam.x + slam.power) / 2;
  const top = pad + FLOOR / 2;
  const front = Math.max(top, pad + waveY(slam, now) / 2);
  if (front >= pad + 192) return;
  const width = right - left;
  box('#ec374373', left, front, width, pad + 192 - front);
  for (let y = front; y < pad + 192; y += 2) {
    for (let x = left + ((y + beat * 2) % 12); x < right - 3; x += 12) box('#ffd25c42', x, y, 4, 2);
  }
  for (const x of [left, right - 2]) box('#ffbc52', x, front, 2, pad + 192 - front);
  if (now < slam.due) {
    const center = (left + right) / 2;
    box('#461531', center - 18, top + 9, 36, 13);
    text('MOVE!', center, top + 16, CREAM);
    for (let j = 0; j < 5; j++) {
      box('#ff644a', center - 2 - j * 2, top + 30 - j * 2, 5 + j * 4, 2);
    }
  } else {
    box('#f64759', left, front - 7, width, 14);
    box('#ff963a', left, front - 5, width, 9);
    box('#fffa86', left, front - 2, width, 5);
    for (let j = 0; j < width - 2; j += 4) {
      box(j % 8 ? CREAM : GOLD, left + j, front - 5, 3, -5 - Math.sin(j + beat) * 8);
    }
  }
}

function vault(p, w, h, pad) {
  const paint = temple(p, w, h, pad);
  const { box, text } = p, cx = w / 2;
  return (state, now, id, padMode) => {
    const { team, gameStage } = state;
    const [orb, slam] = state.entities;
    const beat = sceneryFrame(now, 78), angry = team.done >= 5;
    const broken = gameStage === 'rubble';
    paint(beat, angry);
    if (slam && !broken) lane(p, slam, pad, now, beat);
    titan(p, cx, 49, beat, state, now);
    for (const side of [-1, 1]) {
      let x = cx + side * 80, y = 60 + 4 * Math.sin(beat * .3 + side);
      if (broken) {
        const fall = 1 - (state.stageEndsMs - now) / 1600;
        y += fall * fall * 200;
        x += side * fall * 45;
      } else if (slam && side === (slam.x < GUARDIAN.x ? -1 : 1)) {
        const wait = slam.due - now;
        const travel = Math.max(0, Math.min(1, ((angry ? 1520 : 1920) - wait) / 430, 1 + wait / WAVE_MS));
        x += (pad + slam.x / 2 - x) * travel;
        y -= Math.max(0, Math.min(1, wait / 200)) * 24 * travel;
        if (wait < 0) y += 14 * travel;
      }
      fist(p, x, y, side, angry || !!slam);
    }
    box(night, cx - 68, 2, 136, 12);
    for (let i = 0; i < team.goal; i++) {
      const x = cx - 63 + i * 16;
      const intact = i < team.goal - team.done;
      box(intact ? '#bb3063' : '#543356', x, 4, 14, 8);
      if (intact) {
        box(angry ? '#ff6c30' : rose, x, 4, 14, 6);
        box('#ffc096', x + 1, 4, 11);
      }
    }
    const needed = required(state);
    const local = state.players[id], mine = gameStage === 'pass' && orb.owner === id;
    const blocking = mine && local?.actionAtMs >= orb.power;
    const cue = mine && !blocking && orb.due - state.roundElapsedMs <= SHIELD_MS;
    const words = broken ? 'VICTORY!' : gameStage === 'defeat' ? 'PARTY DOWN'
      : cue ? (padMode ? 'A SHIELD!' : 'SHIELD!')
        : blocking ? 'BLOCK!' : gameStage === 'return' ? 'RETURN!' : gameStage === 'impact' ? 'HIT!'
          : gameStage === 'miss' ? 'MISS!' : angry ? 'FURY' : team.done >= 2 ? 'SLAM' : 'PASS';
    box(night, cx - 96, h - 18, 192, 18);
    text(words, cx - 41, h - 9, cue || blocking || broken ? mint : CREAM, 2);
    for (let i = 0; i < needed; i++) {
      const x = cx + 50 + (i - (needed - 1) / 2) * 14;
      diamond(p, x, h - 9, 6, i < team.ready ? mint : '#806e96');
      diamond(p, x, h - 9, 3, i < team.ready ? '#fff' : night);
    }
  };
}

function shot(g, overlay, state, pad, now) {
  const [orb] = state.entities;
  const home = state.gameStage === 'return';
  const target = home ? GUARDIAN : state.players[orb.owner];
  if (!target || !home && state.gameStage !== 'pass') return;
  const startX = pad + orb.x, startY = pad + orb.y - 16;
  const endX = pad + target.x, endY = pad + target.y - 16;
  const t = Math.min(1, Math.max(0, (now - orb.power) / (orb.due - orb.power)));
  const ready = home || orb.due - state.roundElapsedMs <= SHIELD_MS;
  const color = home ? 0x78faff : ready ? 0x66ffae : 0xffbe54;
  function point(f) {
    return {
      x: startX + (endX - startX) * f,
      y: startY + (endY - startY) * f - 44 * Math.sin(f * Math.PI),
    };
  }
  // The dotted guide bends with the receiver. A shrinking ring reaches the
  // shield on the server's contact deadline, independent of pass distance.
  for (let i = 1; i < 18; i++) {
    if (i / 18 < t) continue;
    const { x, y } = point(i / 18);
    g.fillStyle(0x13203f).fillCircle(x, y, 5).fillStyle(color).fillCircle(x, y, 3);
  }
  if (!home) {
    g.lineStyle(6, 0x110e30).strokeEllipse(endX, endY + 16, 70, 33);
    g.lineStyle(4, color).strokeEllipse(endX, endY + 16, 70, 33);
    const radius = 32 + 52 * (1 - t);
    g.lineStyle(3, color, .85).strokeCircle(endX, endY, radius);
    for (const side of [-1, 1]) {
      const x = endX + 39 * side, y = endY + 1;
      g.fillStyle(color).fillTriangle(x, y, x + side * 12, y - 10, x + side * 12, y + 10);
    }
  }
  for (let i = 11; i >= 0; i--) {
    const { x, y } = point(Math.max(0, t - .017 * i));
    g.fillStyle(color, .45).fillCircle(x, y, 17 - i);
    g.fillStyle(0xfffca6).fillCircle(x, y, 12 - i);
  }
  const { x, y } = point(t);
  const beat = sceneryFrame(now, 55);
  overlay.fillStyle(color, .18).fillCircle(x, y, 26 + beat % 4);
  overlay.fillStyle(0x291344).fillCircle(x, y, 17);
  overlay.fillStyle(color).fillCircle(x, y, 14);
  overlay.fillStyle(0xfffbea).fillCircle(x - 2, y - 2, 9);
  for (let i = 0; i < state.team.ready + 1; i++) {
    const a = TAU * i / (state.team.ready + 1) + beat * .2;
    overlay.fillStyle(0xffffff).fillRect(x - 3 + 22 * Math.cos(a), y - 3 + 22 * Math.sin(a), 6, 6);
  }
}

export function draw(g, state, pad, now, localId, overlay, usingPad) {
  const paint = fieldSurface(g.scene, 'sunken-colossus', (p, w, h) => vault(p, w, h, pad / 2));
  paint(state, now, localId, usingPad);
  shot(g, overlay, state, pad, now);
}

export function mark(overlay, player, state, x, y, size, now, local, character) {
  const [orb] = state.entities;
  if (local && orb.owner === player.id && state.gameStage === 'pass') {
    // Place YOU on the far side of the receiver, clear of the descending orb.
    const reach = 66 * size;
    const left = x + reach > overlay.scene.scale.width || (x > reach && player.x < orb.x);
    character.label.setPosition(left ? -41 : 41, -42);
  }
  if (state.gameStage === 'rubble') {
    pose(character, 'cheer', now);
    character.container.setAlpha(1);
    return;
  }
  if (!player.alive) {
    character.container.setAlpha(.6);
    overlay.lineStyle(4, 0x6affdb).strokeCircle(x, y, REVIVE_RANGE);
    overlay.fillStyle(0x151936).fillCircle(x, y - 11, 18);
    overlay.fillStyle(0x6affdb).fillRect(x - 4, y - 24, 8, 26).fillRect(x - 13, y - 15, 26, 8);
    const start = -Math.PI / 2;
    if (player.distance) {
      overlay.lineStyle(7, 0xffeb8a).beginPath()
        .arc(x, y, REVIVE_RANGE, start, start + TAU * player.distance / REVIVE_MS).strokePath();
    }
    return;
  }
  if (orb.owner === player.id && state.gameStage === 'pass' && player.actionAtMs >= orb.power) {
    pose(character, 'push', now - player.actionAtMs);
    overlay.fillStyle(0x7bffdf, .22).fillCircle(x, y - 16, 32);
    overlay.lineStyle(4, 0x73fef8).strokeCircle(x, y - 16, 32);
    overlay.lineStyle(3, 0xfffeff).beginPath().arc(x, y - 16, 26, -2.6, -1.6).strokePath();
  } else if (player.immuneUntilMs > now) {
    if (now - player.hitAtMs < 540) pose(character, 'hit', now);
    overlay.lineStyle(3, 0xffbf76).strokeCircle(x, y - 16, 31);
  }
  for (const offset of [-8, 8]) {
    const u = x + offset, v = y + 8 * size + 8;
    overlay.fillStyle(0x191335).fillRect(u - 7, v - 6, 14, 10).fillRect(u - 3, v + 4, 6, 3);
    const filled = player.hearts >= (offset < 0 ? 1 : 2);
    overlay.fillStyle(filled ? 0xff536a : 0x6a4566).fillRect(u - 5, v - 3, 10, 5).fillRect(u - 2, v + 1, 4, 4);
    overlay.fillRect(u - 5, v - 5, 4, 2).fillRect(u + 1, v - 5, 4, 2);
    if (filled) overlay.fillStyle(0xffddba).fillRect(u - 4, v - 4, 2, 2);
  }
}
