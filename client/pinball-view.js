import {
  BUMPERS, PIN, bumperRadius, flipperUp, goalAngle, goalHalf, incoming, shouldFlip,
} from '../shared/pinball.js';
import { fieldSurface, sceneryFrame } from './field-surface.js';

const ink = 0x100d2b, steel = 0x7685c9, white = 0xfffce1, cyan = 0x57fff1, hot = 0xff4770;
const letters = {
  1: '010110010010111', 2: '111001111100111', 3: '111001111001111',
  Y: '101101010010010', O: '111101101101111', U: '101101101101111', F: '111100110100100',
  L: '100100100100111', I: '111010010010111', P: '111101111100100',
};

function text(g, label, x, y, scale, color) {
  x -= (label.length * 4 - 1) * scale / 2;
  y -= 2.5 * scale;
  for (const c of label) {
    for (let i = 0; i < 15; i++) {
      if (letters[c][i] === '1') g.fillStyle(color).fillRect(x + i % 3 * scale, y + Math.floor(i / 3) * scale, scale, scale);
    }
    x += scale * 4;
  }
}

function cabinet({ box, oval, stamp }, w, h) {
  const x = w / 2, y = h / 2;
  box('#100b2b', 0, 0, w, h);
  for (let i = 0; i < h; i += 14) {
    box('#251d4e', 0, i, w, 13);
    box('#3e346e', 0, i, w);
  }
  for (const side of [-1, 1]) {
    const u = x + side * 172, tone = side < 0 ? '#fa55ad' : '#3becfa';
    box('#100d2b', u - 33, 8, 66, h - 16);
    box('#7262aa', u - 32, 9, 64, h - 18);
    box('#403368', u - 30, 11, 60, h - 22);
    box('#16102c', u - 24, 16, 48, h - 32);
    for (const v of [16, h - 16]) {
      for (const dx of [-26, 26]) {
        oval('#100d2b', u + dx, v, 4);
        oval('#7e86ba', u + dx, v - 1, 3);
        box('#29204f', u + dx - 2, v - 1, 5);
      }
    }
    for (const d of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const stripe = y + d * (50 + i * 10);
        for (let j = -16; j <= 16; j++) {
          box(i === 3 ? tone : '#6459a2', u + j, stripe + d * Math.abs(j) * .4, 1, 5);
        }
      }
      stamp(['....####', '...####.', '..####..', '.######.', '...###..', '..###...', '.##.....', '#.......'],
        { '#': tone }, u - 12, y + d * 110 - 12, 3);
    }
    box('#37316b', u - 24, y - 26, 48, 52);
    box('#141436', u - 22, y - 24, 44, 48);
  }
  for (const [radius, tint] of [[139, '#100d2b'], [136, '#504789'], [133, '#262251'], [125, '#7064aa'],
    [121, '#201342'], [118, '#56e7f0'], [117, '#177190'], [115, '#171738'], [107, '#1d1c44']]) {
    oval(tint, x, y, radius);
  }
  for (let i = 0; i < 80; i++) {
    const a = i * Math.PI / 40;
    box('#181130', x + Math.cos(a) * 129 - 2, y + Math.sin(a) * 129 - 2, 5, 5);
  }
  for (let u = -96; u <= 96; u += 8) {
    for (let v = -96; v <= 96; v += 8) {
      if (Math.hypot(u, v) < 103) box('#42356d', x + u, y + v, 2, 2);
    }
  }
  for (const r of [64, 73, 82]) {
    for (let i = 0; i < 250; i++) {
      const a = i * Math.PI / 125;
      box('#554689', x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
  }
  stamp(['....####', '...####.', '..####..', '.######.', '...###..', '..###...', '.##.....', '#.......'],
    { '#': '#5e4a96' }, x - 12, y - 11, 3);
}

function strikeArc(g, x, y, radius, start, end, width, color) {
  g.lineStyle(width, color).beginPath().arc(x, y, radius, start, end).strokePath();
}

function goal(g, state, player, pad, now, local, incomingSoon) {
  const x = PIN.x + pad, y = PIN.y + pad;
  const center = goalAngle(player.lane, state.laneCount), half = goalHalf(state.laneCount);
  const nx = Math.cos(center), ny = Math.sin(center);
  const color = Number.parseInt(player.color.slice(1), 16);
  const active = flipperUp(player, now), shield = player.immuneUntilMs > now;
  const light = active || shield;
  const pulse = incomingSoon && !light;
  const stripe = pulse ? hot : shield ? cyan : color;
  strikeArc(g, x, y, 230, center - half, center + half, 23, ink);
  strikeArc(g, x, y, 238, center - half, center + half, local ? 7 : 4, color);
  if (local) strikeArc(g, x, y, 246, center - half, center + half, 3, white);
  if (pulse) strikeArc(g, x, y, 221, center - half, center + half, 6, hot);
  // Both end hinges keep the gap visible. A flip swings the plate across
  // the opening, from the chosen hinge to the opposite one.
  if (light) {
    const r = now - player.dingAtMs < 220 && player.dingAtMs >= 0 ? 213 : 220;
    strikeArc(g, x, y, r, center - half, center + half, 17, stripe);
    strikeArc(g, x, y, r - 4, center - half, center + half, 4, white);
  }
  for (const side of [-1, 1]) {
    const angle = center + side * half, u = x + Math.cos(angle) * 228, v = y + Math.sin(angle) * 228;
    const lever = angle - side * half * .29;
    const a = x + Math.cos(lever) * 215, b = y + Math.sin(lever) * 215;
    g.lineStyle(18, ink).lineBetween(u, v, a, b);
    g.lineStyle(12, stripe).lineBetween(u, v, a, b);
    g.fillStyle(ink).fillCircle(u, v, 11);
    g.fillStyle(active && side === player.charge ? white : color).fillCircle(u, v, 8);
    g.fillStyle(white).fillCircle(u - 2, v - 2, 3);
  }
  for (let i = 0; i < 2; i++) {
    const u = x + 258 * nx + (i * 22 - 11) * ny, v = y + 258 * ny - (i * 22 - 11) * nx;
    g.fillStyle(ink).fillCircle(u, v, 11);
    g.fillStyle(i < player.hearts ? color : 0x493864).fillCircle(u, v, 8);
    if (i < player.hearts) g.fillStyle(white).fillCircle(u - 2, v - 2, 3);
  }
  if (local) {
    const u = x + nx * 283, v = y + ny * 283;
    g.fillStyle(ink).fillRect(u - 33, v - 16, 66, 32);
    text(g, 'YOU', u, v, 5, white);
  }
}

function bumper(g, bumper, i, pad, now) {
  const x = bumper.x + pad, y = bumper.y + pad;
  const color = BUMPERS[i].color;
  if (bumper.owner && now < bumper.due) {
    const r = 50 + 20 * (bumper.due - now) / PIN.warningMs;
    g.lineStyle(3, color).strokeCircle(x, y, r);
    g.lineStyle(2, white).strokeCircle(x, y, 50);
  }
  const r = bumperRadius(bumper, now);
  if (now - bumper.power < 240) {
    const t = (now - bumper.power) / 240;
    g.lineStyle(5, white, 1 - t).strokeCircle(x, y, r + t * 20);
  }
  g.fillStyle(ink).fillCircle(x, y + 4, r + 3);
  g.fillStyle(color).fillCircle(x, y, r);
  g.lineStyle(2, white).strokeCircle(x, y - 2, r - 3);
  g.fillStyle(ink).fillCircle(x, y - 1, 14);
  text(g, String(i + 1), x, y - 1, 4, white);
}

function marble(g, ball, hit, pad, now) {
  const x = pad + ball.x, y = pad + ball.y;
  const dx = Math.cos(ball.power), dy = Math.sin(ball.power);
  if (ball.due > now) {
    const progress = Math.min(1, (ball.due - now) / 1500);
    g.lineStyle(3, 0xffbd4a).strokeCircle(x, y, 16 + 14 * progress);
  } else {
    for (let i = 1; i < 6; i++) {
      g.fillStyle(cyan, .7 - i / 9).fillCircle(x - dx * i * 7, y - dy * i * 7, 10 - i);
    }
  }
  if (hit && hit.lane >= 0 && hit.ms < 1900) {
    const length = Math.hypot(hit.x - ball.x, hit.y - ball.y);
    for (let i = 17; i < length; i += 13) {
      g.fillStyle(hit.ms < 550 ? hot : white).fillCircle(x + dx * i, y + dy * i, 2.5);
    }
  }
  g.fillStyle(ink).fillCircle(x, y + 2, 14);
  g.fillStyle(steel).fillCircle(x, y, PIN.radius);
  g.fillStyle(0xc6efff).fillCircle(x - 1, y - 2, 9);
  g.fillStyle(white).fillCircle(x - 4, y - 4, 5);
}

export function drawPinball(g, state, pad, now, localId) {
  fieldSurface(g.scene, 'neon-arcade', cabinet);
  const me = state.players[localId], beat = sceneryFrame(now, 100);
  const ready = shouldFlip(state, me);
  const cx = PIN.x + pad, cy = PIN.y + pad;
  for (let i = 0; i < 80; i++) {
    const angle = i * Math.PI / 40;
    g.fillStyle((i + beat) % 5 ? 0x8164b1 : 0xf9fbc3).fillRect(
      Math.round(cx + Math.cos(angle) * 258) - 3, Math.round(cy + Math.sin(angle) * 258) - 3, 6, 6);
  }
  for (const side of [-1, 1]) {
    const x = cx + side * 344;
    if (ready) {
      g.fillStyle(hot).fillRect(x - 42, cy - 23, 84, 46);
      text(g, 'FLIP', x, cy, 5, white);
    } else {
      const color = side < 0 ? 0xff55ad : cyan;
      g.fillStyle(color).fillTriangle(x + side * 28, cy, x - side * 14, cy - 27, x - side * 14, cy + 27);
      g.fillStyle(ink).fillTriangle(x + side * 12, cy, x - side * 16, cy - 16, x - side * 16, cy + 16);
    }
  }
  const balls = [], threatened = new Set();
  for (const e of state.entities) {
    if (e.kind !== 'ball') continue;
    const hit = incoming(state, e, now);
    if (hit && hit.ms < 550) threatened.add(hit.lane);
    balls.push([e, hit]);
  }
  for (const p of Object.values(state.players)) {
    if (p.participating && p.alive) goal(g, state, p, pad, now, p.id === localId, threatened.has(p.lane));
  }
  BUMPERS.forEach((_, i) => bumper(g, state.entities[i], i, pad, now));
  for (const [ball, hit] of balls) marble(g, ball, hit, pad, now);
}
