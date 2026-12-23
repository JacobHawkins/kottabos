import { ESCAPE_WARNING_MS, ghostTeams, TRAP_RANGE } from '../shared/ghosts.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const night = '#181432', brass = '#c28157', sky = '#92e9ff';
const tau = Math.PI * 2;

function sparkle({ box }, x, y, r, color) {
  box(color, x - r, y, 2 * r + 1);
  box(color, x, y - r, 1, 2 * r + 1);
  box('#fffdee', x, y);
}

// Tall arched windows, mullions and velvet swags above the dance floor.
function windowBay(p, x) {
  const { oval, box } = p;
  for (const [r, color] of [[13, night], [12, '#88618f'], [11, night], [9, '#4376c2']]) {
    oval(color, x, 12, r);
    box(color, x - r, 12, r * 2 + 1, 11);
  }
  box('#63bdea', x - 9, 12, 19, 9);
  box('#b5eeff', x - 9, 16, 19, 5);
  sparkle(p, x - 3, 7, 2, sky);
  box(CREAM, x + 3, 5);
  box(CREAM, x + 6, 8);
  for (const dx of [-5, 0, 5]) box('#423069', x + dx, dx ? 10 : 3, 1, dx ? 11 : 18);
  box('#423069', x - 9, 10, 19);
  box('#423069', x - 9, 15, 19);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const u = x + side * (8 + i);
      const length = Math.min(22, 2 + i * i / 5);
      box(['#62204e', '#9e3365', '#c94c6f', '#732954'][i % 4], u, 0, 1, length);
      box(brass, u, length);
    }
    box(GOLD, x + side * 16 - 3, 13, 7, 2);
    box(brass, x + side * 13, 14, 1, 4);
  }
  box(night, x - 13, 21, 27, 3);
  box('#7781bf', x - 12, 21, 25);
}

function bookcase({ box }, x, y, random) {
  box(night, x - 11, y, 23, 48);
  box('#46233c', x - 10, y, 21, 46);
  for (let shelf = y + 3; shelf < y + 46; shelf += 11) {
    box('#231733', x - 8, shelf - 1, 17, 10);
    for (let i = x - 8; i < x + 8;) {
      const w = 2 + random(2), h = 5 + random(4);
      const shade = ['#436896', '#36887a', '#9f4055', '#a46564', '#683b7f'][random(5)];
      box(shade, i, shelf + 8 - h, w, h);
      box('#f9a96f88', i, shelf + 9 - h, w);
      i += w + 1;
    }
    box('#955465', x - 9, shelf + 8, 19, 2);
    box('#673449', x - 9, shelf + 9, 19);
  }
  for (const dx of [-10, 9]) box('#9a5360', x + dx, y, 2, 46);
}

function rug({ box, oval }, x, y) {
  for (let i = -84; i <= 84; i += 3) box('#be7763', x + i, y - 65, 1, 130);
  for (const [d, shade] of [[0, '#271533'], [2, '#984369'], [4, '#a96a68'],
    [5, '#5b224a'], [11, '#ac6264'], [12, '#4c2149'], [14, '#732750']]) {
    box(shade, x - 88 + d, y - 62 + d, 176 - 2 * d, 124 - 2 * d);
  }
  for (const side of [-1, 1]) {
    for (let i = -72; i <= 72; i += 12) oval('#bd7263', x + i, y + side * 54, 2, 1);
    for (let i = -48; i <= 48; i += 12) oval('#bd7263', x + side * 80, y + i, 1, 2);
    for (const turn of [-1, 1]) {
      const u = x + side * 66, v = y + turn * 40;
      oval('#582147', u, v, 10, 8);
      box('#ad5962', u - 1, v - 6, 3, 13);
      box('#ad5962', u - 7, v - 1, 15, 3);
      oval('#803055', u, v, 4);
      oval('#c4776a', u, v, 2);
    }
  }
  // The crescent and its embroidered rays stay low-contrast beneath the ghosts.
  for (let i = 0; i < 24; i++) {
    const a = i * tau / 24;
    for (let r = 33; r < (i % 2 ? 39 : 46); r++) {
      box('#934063', x + Math.sin(a) * r * 1.25, y + Math.cos(a) * r, 2, 2);
    }
  }
  oval('#ac5262', x, y, 37, 31);
  oval('#552049', x, y, 36, 30);
  oval('#762c56', x, y, 32, 26);
  oval('#aa4d60', x - 2, y, 20);
  oval('#762c56', x + 6, y - 5, 18);
  for (let i = -7; i <= 7; i++) {
    const h = Math.floor((7 - Math.abs(i)) ** 2 / 6);
    box('#aa4d60', x + 7 + i, y - 4 - h, 1, h * 2 + 1);
  }
}

function manor(p, width, height, pad) {
  const { box, oval } = p, random = scatter(3018);
  const mid = width / 2, bottom = height - pad;
  const candles = [], windows = [55, 103, width - 103, width - 55];
  box(night, 0, 0, width, height);
  box('#2b254c', pad, pad, width - pad * 2, bottom - pad);
  for (let y = pad; y <= bottom; y += 12) {
    for (let x = pad + (y % 24); x <= width - pad; x += 24) {
      const tile = y % 24 ? '#393363' : '#49416f';
      for (let d = -11; d <= 11; d++) {
        const r = 11 - Math.abs(d);
        box(tile, x - r, y + d, 2 * r + 1);
        box('#9288c542', x - r, y + d);
      }
      box('#71629a', x - 1, y - 1, 3, 3);
    }
  }
  rug(p, mid, height / 2);
  for (const inset of [0, 8, 16, 24]) {
    const length = bottom - pad - inset * 2;
    box('#160d3333', pad + inset, pad + inset, width - 2 * (pad + inset), 8);
    box('#160d3333', pad + inset, bottom - inset - 8, width - 2 * (pad + inset), 8);
    for (const x of [pad + inset, width - pad - inset - 8]) box('#160d3333', x, pad + inset, 8, length);
  }
  for (const x of windows) {
    for (let i = 0; i < 92; i++) {
      const u = x + (mid - x) * i / 350;
      box(i < 25 ? '#85d9ff45' : i < 61 ? '#85d9ff26' : '#85d9ff0e', u - 10 - i * .06, pad + i, 21 + i * .12);
      if (i < 55) box('#acdeff22', u + 2, pad + i, 5);
    }
  }
  for (const [d, color] of [[0, night], [2, '#693d5c'], [4, brass], [5, '#3c243e'], [8, '#7f4860']]) {
    const e = pad - d;
    box(color, 0, 0, width, e);
    box(color, 0, height - e, width, e);
    for (const x of [0, width - e]) box(color, x, 0, e, height);
  }
  for (const x of windows) windowBay(p, x);
  for (const x of [12, width - 12]) {
    for (let y = 0; y < height; y += 48) bookcase(p, x, y, random);
    for (let y = 22; y <= bottom; y += 48) {
      box(night, x - 9, y - 9, 19, 15);
      box('#8c4b4f', x - 8, y - 8, 17, 12);
      box(brass, x - 7, y - 8, 15);
      box('#371d40', x - 6, y - 7, 13, 10);
      candles.push([x, y]);
    }
  }
  for (const side of [-1, 1]) {
    for (const x of [mid + side * 30, mid + side * 137]) {
      box(night, x - 5, 0, 11, pad);
      box('#ae6a6b', x - 3, 0, 7, pad - 3);
      box('#693752', x, 0, 2, pad - 3);
      candles.push([x, pad - 3]);
    }
    for (let i = 0; i < 6; i++) {
      const x = mid + side * (44 + 21 * i);
      box(night, x - 8, bottom + 7, 17, 17);
      box('#aa625d', x - 7, bottom + 8, 15);
      box('#7b4354', x - 6, bottom + 10, 13, 12);
      box('#41213d', x - 5, bottom + 11, 11, 11);
      if (i % 2 === 0) candles.push([x, bottom + 13]);
    }
  }
  for (let i = 0; i < 5; i++) {
    const y = bottom + 5 * i, w = 30 + i * 2;
    box(night, mid - w, y, w * 2, 5);
    box('#825877', mid - w + 1, y, w * 2 - 2, 3);
    box(brass, mid - 19, y, 38, 5);
    box('#842651', mid - 17, y, 34, 5);
    box('#c14b63', mid - 17, y, 34, 2);
  }
  for (const [r, color] of [[14, night], [12, brass], [11, GOLD], [10, night], [8, CREAM]]) oval(color, mid, 12, r);
  for (let i = 0; i < 12; i++) box(INK, mid + Math.cos(i * tau / 12) * 7, 12 + Math.sin(i * tau / 12) * 7);
  const restore = p.copy();
  return (beat, remaining) => {
    restore();
    // Both hands meet at midnight, even when decorative motion is disabled.
    for (let i = 0; i < 6; i++) {
      box(INK, mid, 12 - i);
      box('#a43553', mid - i * Math.sin(remaining * tau), 12 - i * Math.cos(remaining * tau), 2, 2);
    }
    for (const [x, y] of candles) {
      const sway = Math.round(Math.sin((beat + x + y) / 2));
      oval('#ff72331a', x, y - 6, 21 + sway);
      oval('#ff843531', x, y - 6, 13 + sway);
      oval('#ffa13255', x, y - 6, 7);
      box(night, x - 4, y, 9, 3);
      box(GOLD, x - 3, y, 7);
      box('#ffc385', x - 1, y - 4, 3, 4);
      oval('#ff722c', x, y - 7, 2, 3);
      box(GOLD, x + sway, y - 11, 1, 5);
      box(CREAM, x, y - 8, 1, 3);
    }
    for (let i = 0; i < 28; i++) {
      const age = (beat + 7 * i) % 58;
      const x = windows[i % 4] + Math.sin(i + age / 9) * 14;
      box(age < 23 ? '#a8c2f4' : '#897aad', x, pad + age);
    }
  };
}

const SPIRIT = [
  '..##.........##..', '..#w#..###..#w#..', '..#ww##www##ww#..', '..#wwwwwwwwwww#..',
  '.#wwwwwwwwwwwww#.', '.#wwwhhhhhhhwww#.', '.#whhhhhhhhhhhw#.', '.#whhhhhhhhhhhw#.',
  '.#whhhhhhhhhhhw#.', '.#whhhhhhhhhhhw#.', '.#whrrahhharrhh#.', '.#whhhhhhhhhhha#.',
  '..#ahhhhhhhhha#..', '...#aahhhhhaa#...', '....#aahhhaa#....', '.....#ahha##.....',
];
const CROWN = [
  '......#......', '##...#y#...##', '#w#..#y#..#w#', '#yy##ywy##yy#',
  '.#yyyyryyyy#.', '.#oooooooyo#.', '.###########.',
];
const CROWN_COLORS = { '#': night, w: CREAM, y: GOLD, o: '#d98238', r: '#e63563' };
const GLOW = ['#b1ffed', '#ffe0ee', '#e1cdff'];
const SHADOW = ['#4fc7d6', '#eb7ebd', '#a58fff'];

function spirit(p, { ghost, frozen }, pad, beat) {
  const { stamp, oval, box } = p, n = Number(ghost.id), royal = ghost.kind === 'royal';
  const s = royal ? 2 : 1, wave = Math.round(Math.sin(beat * .55 + n));
  const x = Math.round((pad + ghost.x) / 2), ground = Math.round((pad + ghost.y) / 2);
  const y = ground + (royal ? 2 : -4) + (frozen ? 0 : wave * 2);
  const h = frozen ? '#9cefff' : GLOW[n % 3], a = frozen ? '#29b2e4' : SHADOW[n % 3];
  oval('#180b33aa', x, ground + 9 * s, 8 * s, 3);
  oval(h + '26', x, y, 14 * s);
  oval(h + '3d', x, y, 11 * s);
  const pixel = (color, u, v, w = 1, height = 1) => box(color, x + u * s, y + v * s, s * w, s * height);
  const sway = frozen ? 0 : wave;
  for (let k = 0; k < 6; k++) {
    const dx = -2 - k + sway * Math.min(k, 2);
    pixel(night, dx - 1, 7 + k, 8 - k);
    if (k < 5) pixel(k > 1 ? a : h, dx, 7 + k, 6 - k);
  }
  stamp(SPIRIT, { '#': night, w: '#fffeee', h, a, r: '#fc97a8' }, x - 8 * s, y - 8 * s, s);
  for (const sign of [-1, 1]) {
    const u = 4 * sign;
    pixel(night, u + (sign > 0 ? -1 : 0), -2, 2, 4);
    pixel('#ffffff', u, -2);
    if (royal && !frozen) pixel(night, u - sign - 1, -3, 3);
    const v = frozen ? -3 : 2 + sway;
    oval(night, x + 9 * s * sign, y + v * s, 2 * s);
    oval(h, x + 9 * s * sign, y + v * s, 2 * s - 1);
    if (frozen) sparkle(p, x + sign * (9 * s + 3), y - sign * 6 * s, 2, sky);
  }
  if (frozen) pixel('#32476f', 0, 2, 2, 2);
  else {
    pixel(night, -1, 2, 4, 2);
    pixel('#ef5279', 0, 3, 2);
  }
  if (royal) stamp(CROWN, CROWN_COLORS, x - 6 * s, y - 13 * s, s);
}

function beam(g, pad, ghost, player, local, beat) {
  const x = pad + player.x, y = pad + player.y - 10;
  const dx = ghost.x - player.x, dy = ghost.y - player.y, distance = Math.hypot(dx, dy);
  // Stop at the sprite's rim so light never bleaches out the ghost's face.
  const reach = distance - (ghost.kind === 'royal' ? 33 : 18);
  if (reach < 8) return;
  const tx = x + dx * reach / distance, ty = y + dy * reach / distance;
  const w = (local ? 18 : 13) / distance;
  g.fillStyle(0xffce54, local ? .62 : .4).fillTriangle(x, y, tx - dy * w, ty + dx * w, tx + dy * w, ty - dx * w);
  g.lineStyle(local ? 5 : 3, 0xfffaba, .92).lineBetween(x, y, tx, ty);
  const t = (beat % 7) / 7;
  g.fillStyle(0xfffee6).fillCircle(x + t * (tx - x), y + t * (ty - y), 4);
}

const NUMBERS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001'];
function digit(g, bits, x, y, color) {
  g.fillStyle(color);
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === '1') g.fillRect(x + 4 * (i % 3), y + 4 * Math.floor(i / 3), 4, 4);
  }
}

function countBelow(g, y) {
  return y < g.scene.scale.height - 91;
}

function royalCount(g, team, x, y) {
  const joined = Math.min(team.required, team.lights.length + Number(Boolean(team.catcher)));
  const v = y + (countBelow(g, y) ? 74 : -74);
  g.fillStyle(0x17132e, .95).fillRoundedRect(x - 36, v - 15, 72, 30, 6);
  const tint = team.catcher ? 0x82ffba : 0xffdc75;
  g.fillStyle(tint).fillCircle(x - 24, v - 6, 4).fillRect(x - 30, v, 12, 8);
  digit(g, NUMBERS[joined], x - 13, v - 10, tint);
  digit(g, '001001010100100', x + 2, v - 10, 0xfff3df);
  digit(g, NUMBERS[team.required], x + 17, v - 10, 0xfff3df);
}

function escapeWarning(g, team, pad, now, teams) {
  const { ghost, frozen } = team;
  const left = ghost.due - now;
  if (!ghost.due || left > ESCAPE_WARNING_MS) return;
  const x = Math.round(ghost.x + pad), y = Math.round(ghost.y + pad);
  // Keep the alert beyond the catch ring and opposite the crown's player
  // count. For ordinary wisps, switch sides if another ghost is just above.
  const royal = ghost.kind === 'royal';
  const offset = royal || frozen || ghost.power ? TRAP_RANGE + 24 : 48;
  const below = royal ? !countBelow(g, y) : teams.some(other => other !== team &&
    Math.abs(other.ghost.x - ghost.x) < 48 && Math.abs(other.ghost.y - ghost.y + offset) < 43);
  const v = y + (below ? offset : -offset);
  const rim = left <= 1000 ? 0xff4545 : 0xff872d;
  g.fillStyle(0x180d28).fillRoundedRect(x - 28, v - 18, 56, 36, 5);
  g.fillStyle(rim).fillRoundedRect(x - 26, v - 16, 52, 32, 3);
  g.fillStyle(0x711a36).fillRect(x - 23, v - 13, 46, 26);
  // The triangle and draining meter stay readable without flashing.
  g.fillStyle(0xffdc58);
  for (let i = 0; i < 5; i++) g.fillRect(x - 12 - 2 * i, v - 12 + 4 * i, 4 + 4 * i, 4);
  g.fillStyle(0x461434).fillRect(x - 12, v - 7, 4, 7).fillRect(x - 12, v + 3, 4, 3);
  digit(g, NUMBERS[Math.max(1, Math.ceil(left / 1000))], x + 6, v - 12, 0xfff9db);
  g.fillStyle(0x180d28).fillRect(x - 23, v + 9, 46, 5);
  g.fillStyle(0xffed96).fillRect(x - 23, v + 9, Math.round(46 * Math.max(0, left) / ESCAPE_WARNING_MS), 5);
}

function trap(g, overlay, team, pad) {
  const { ghost, frozen, catcher } = team;
  const x = ghost.x + pad, y = ghost.y + pad;
  if (ghost.kind === 'royal') royalCount(overlay, team, x, y);
  if (!frozen && !ghost.power) return;
  const color = catcher ? 0x79ffab : 0x83f6ff;
  g.lineStyle(7, 0x151436, .8).strokeCircle(x, y, TRAP_RANGE);
  g.lineStyle(3, color).strokeCircle(x, y, TRAP_RANGE);
  for (let i = 0; i < 8; i++) {
    const angle = tau * i / 8;
    g.fillStyle(0xfffde7).fillCircle(x + TRAP_RANGE * Math.cos(angle), y + TRAP_RANGE * Math.sin(angle), 3);
  }
  if (catcher) {
    overlay.lineStyle(3, 0x85ffac).strokeEllipse(catcher.x + pad, catcher.y + pad, 48, 24);
  }
  if (ghost.power > 0) {
    const start = -Math.PI / 2, end = start + tau * ghost.power;
    overlay.lineStyle(9, 0x161336, .86).beginPath().arc(x, y, TRAP_RANGE, start, end).strokePath();
    overlay.lineStyle(5, 0x8cffab).beginPath().arc(x, y, TRAP_RANGE, start, end).strokePath();
    overlay.fillStyle(0xfff392).fillCircle(x + TRAP_RANGE * Math.cos(end), y + TRAP_RANGE * Math.sin(end), 6);
  }
}

function drawBurst(g, { x, y, start }, now) {
  const t = (now - start) / 520;
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12, r = 18 + Math.sqrt(t) * (i % 2 ? 57 : 34);
    const u = x + Math.cos(a) * r, v = y + Math.sin(a) * r - 14 * t;
    g.fillStyle(i % 2 ? 0xffda70 : 0xa4ffec, 1 - t);
    g.fillRect(u - 6, v - 2, 12, 4).fillRect(u - 2, v - 6, 4, 12);
  }
}

export function drawGhosts(g, state, pad, now, playerId, overlay) {
  const beat = sceneryFrame(now, 100), teams = ghostTeams(state);
  const paint = fieldSurface(g.scene, 'moonveil', (p, w, h) => {
    const room = manor(p, w, h, pad / 2);
    let round, lastTick, lastBeat, previous = [], bursts = [];
    return (state, teams, now, beat) => {
      if (round !== state.round) {
        round = state.round;
        previous = [];
        bursts = [];
        lastTick = undefined;
      }
      if (lastTick !== state.tick || lastBeat !== beat) {
        room(beat, Math.max(0, 1 - now / state.gameEndsMs));
        for (const team of teams) spirit(p, team, pad, beat);
        if (lastTick !== state.tick) {
          for (const old of previous) {
            // Escapes keep the same ID at their new position.
            if (!teams.some(({ ghost }) => ghost.id === old.id)) bursts.push({ ...old, start: now });
          }
          previous = teams.map(({ ghost }) => ({ id: ghost.id, x: pad + ghost.x, y: pad + ghost.y }));
        }
        lastTick = state.tick;
        lastBeat = beat;
      }
      bursts = bursts.filter(burst => now >= burst.start && now < burst.start + 520);
      return bursts;
    };
  });
  for (const burst of paint(state, teams, now, beat)) drawBurst(overlay, burst, now);
  for (const team of teams) {
    for (const player of team.lights) beam(g, pad, team.ghost, player, player.id === playerId, beat);
    trap(g, overlay, team, pad);
  }
  if (state.phase === 'playing') {
    for (const team of teams) escapeWarning(overlay, team, pad, now, teams);
  }
}
