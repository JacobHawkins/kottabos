import { GATE, PLATES, SPRINGS, SPRING_MS } from '../shared/lobby.js';
import { STEP_MS } from '../shared/constants.js';
import { pose } from './crew.js';

const ink = 0x272340, honey = 0xffc95a, cream = 0xffefb0, mint = 0x5cffe0;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

export function animateVillagePlayer(c, player, state, time) {
  const elapsed = state.tick * STEP_MS - player.jumpedAtMs;
  if (player.jumpedAtMs >= 0 && elapsed >= 0 && elapsed < SPRING_MS) {
    pose(c, 'jump', elapsed);
    c.sprite.setY(-Math.sin(elapsed / SPRING_MS * Math.PI) * 42);
  } else if (Math.hypot(player.x - state.ball.x, player.y - state.ball.y) < 35) {
    pose(c, 'push', time);
  }
}

export function drawVillage(g, state, pad, time) {
  const frame = reduce.matches ? 0 : Math.floor(time / 140);
  const box = (color, x, y, w, h) => g.fillStyle(color).fillRect(x * 3, y * 3, w * 3, h * 3);
  // The static canopy is baked. Only a few clusters turn in the wind.
  for (let i = 0; i < 33; i++) {
    const x = i < 15 ? 4 + i * 19 : i % 2 ? 4 : 281;
    const y = i < 15 ? 3 : 11 + (i - 15) * 9;
    const shift = (frame + i * 3) % 7 < 2 ? 1 : 0;
    box(0x328955, x, y + 1, 4, 2);
    box(0x89cb55, x + shift, y, 3, 2);
    box(0xbee45a, x + shift + 2, y - 1, 2, 1);
  }
  for (let i = 0; i < 4; i++) {
    box((frame + i) % 4 === 1 ? 0xffffff : honey, (i % 2 ? 216 : 66) + 2, i < 2 ? 51 : 96, 2, 2);
  }
  for (const side of [0, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = (side ? 226 : 25) + i * 6;
      const sway = (frame + i) % 9 < 3 ? 1 : 0;
      box(0x328955, x, 144, 1, 4);
      box(0xff8586, x - 1 + sway, 143, 3, 2);
      box(cream, x + sway, 142, 1, 2);
    }
    const x = (side ? 243 : 39) + Math.round(Math.sin(frame / 10 + side) * 10);
    const y = 134 + Math.round(Math.sin(frame / 7) * 9);
    box(ink, x, y, 3, 2);
    box(honey, x + 1, y, 1, 2);
    box(cream, x, y - 1, frame % 2 + 1, 1);
  }
  // Spring flowing over the cliff at the foot of the island.
  box(0x21649b, 131, 166, 26, 26);
  box(0x32bfc2, 132, 167, 24, 25);
  for (let i = 0; i < 8; i++) {
    const x = 132 + i * 3;
    box(0x6aede1, x, 166, 2, 2);
    box(i % 2 ? 0x6aede1 : 0x1d95b0, x, 176, 2, 16);
    box(0xfffbdb, x, 176 + (frame * 2 + i * 5) % 14, 1, 3);
    box(0x6aede1, x, 190 - (frame + i) % 3, 3, 4);
  }
  for (let i = 0; i < 14; i++) box(0x6aede1, (frame + 21 * i) % 285, 188 + i % 4, 3, 1);
  PLATES.forEach((plate, i) => {
    const x = plate.x + pad, y = plate.y + pad, lit = state.plates & (1 << i);
    g.fillStyle(ink).fillEllipse(x, y + 3, 53, 38);
    g.fillStyle(lit ? mint : honey).fillEllipse(x, y, 48, 33);
    g.fillStyle(lit ? 0x237666 : 0xb35840).fillEllipse(x, y, 39, 25);
    g.fillStyle(cream).fillRect(x - 3, y - 9, 6, 18).fillRect(x - 9, y - 3, 18, 6);
  });
  const gateX = pad + GATE.x, gateY = pad + GATE.y;
  for (const i of [0, 1]) {
    g.fillStyle(state.gateOpen || (state.plates & 1 << i) ? mint : honey)
      .fillRect(gateX - 18 + i * (GATE.width + 24), gateY - 12, 12, 12);
  }
  if (!state.gateOpen) {
    for (let i = 0; i < 8; i++) {
      const x = gateX + i * 18 + 3;
      g.fillStyle(ink).fillRect(x, gateY - 15, 12, 39);
      g.fillStyle(honey).fillRect(x + 3, gateY - 12, 6, 33);
    }
    g.fillStyle(ink).fillRect(gateX, gateY, GATE.width, 12);
    g.fillStyle(0xb6604d).fillRect(gateX, gateY + 3, GATE.width, 6);
  }
  for (const spring of SPRINGS) {
    const x = pad + spring.x, y = pad + spring.y;
    g.fillStyle(ink).fillRect(x - 24, y - 15, 48, 36);
    g.fillStyle(0xb24d51).fillRect(x - 21, y - 12, 42, 30);
    const h = y - 14 - frame % 3 * 2;
    g.fillStyle(0xea6743).fillRect(x - 21, h, 42, 24);
    for (let j = 0; j < 4; j++) {
      g.fillStyle(cream).fillRect(x - 3 - j * 3, h + 3 + j * 3, 6, 6).fillRect(x - 3 + j * 3, h + 3 + j * 3, 6, 6);
    }
  }
  const { x, y, vx, vy } = state.ball;
  const bx = Math.round(x) + pad, by = Math.round(y) + pad;
  const spin = (x + y) / 9;
  g.fillStyle(ink, .45).fillEllipse(bx, by + 10, 36, 12);
  if (Math.hypot(vx, vy) > 140) g.lineStyle(4, cream, .6).lineBetween(bx, by, bx - vx / 10, by - vy / 10);
  g.fillStyle(ink).fillCircle(bx, by, 16);
  g.fillStyle(0xfffbdb).fillCircle(bx, by, 13);
  for (let i = 0; i < 3; i++) {
    const angle = spin + i * Math.PI * 2 / 3;
    g.fillStyle(0xc53245).fillRect(bx - 4 + Math.round(8 * Math.cos(angle)), by - 4 + Math.round(8 * Math.sin(angle)), 8, 8);
  }
  g.fillStyle(ink).fillRect(bx - 3, by - 3, 6, 6);
}
