import { GATE, PLATES, SPRINGS, SPRING_MS } from '../shared/lobby.js';
import { STEP_MS } from '../shared/constants.js';
import { pose } from './crew.js';
import { drawScenery, sceneryFrame } from './village-scenery.js';

const ink = 0x272340, honey = 0xffc95a, cream = 0xffefb0, mint = 0x5cffe0;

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
  const frame = sceneryFrame(time);
  const box = (color, x, y, w, h) => g.fillStyle(color).fillRect(x * 3, y * 3, w * 3, h * 3);
  drawScenery(box, frame, state.waterfallLit);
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
