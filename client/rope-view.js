import { jumpHeight, STRIKES_OUT, WHEEL_POINTS } from '../shared/rope.js';

export const COURT_WIDTH = 640;
export const COURT_HEIGHT = 400;
const CX = 320, CY = 160, RADIUS = 129;
const STEP = 2 * Math.PI / WHEEL_POINTS;
const INKS = [0xffbb68, 0x86dfc9, 0xff859d, 0xa796ff];

function symbol(g, index, x, y) {
  g.fillStyle(0x152631).fillCircle(x, y, 13).lineStyle(2, INKS[index % 4]).strokeCircle(x, y, 13);
  g.fillStyle(INKS[index % 4]);
  switch (index % 4) {
    case 0: g.fillTriangle(x, y - 8, x - 7, y + 5, x + 7, y + 5); break;
    case 1: g.fillRect(x - 6, y - 6, 12, 12); break;
    case 2: g.fillCircle(x, y, 7); break;
    case 3: g.fillRect(x - 2, y - 8, 4, 16).fillRect(x - 8, y - 2, 16, 4); break;
  }
}

export function drawCourt(g, wheel, state, now) {
  const progress = Math.max(0, Math.min(1, (now - state.ropeStartMs) / (state.ropeHitMs - state.ropeStartMs)));
  const rotation = Math.PI / 2 + STEP * ((state.ropeSwing - 1) % WHEEL_POINTS + progress);
  g.fillStyle(0x10212c).fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);
  g.fillStyle(0x1c3943).fillCircle(CX, CY, RADIUS + 10);
  g.lineStyle(2, 0x507278).strokeCircle(CX, CY, RADIUS + 17);
  g.lineStyle(6, 0x3b6570).strokeCircle(CX, CY, RADIUS);
  g.lineStyle(1, 0x537984).strokeCircle(CX, CY, RADIUS - 24);
  for (let i = 0; i < WHEEL_POINTS; i++) {
    const angle = rotation + i * STEP;
    const x = CX + Math.cos(angle) * RADIUS, y = CY + Math.sin(angle) * RADIUS;
    wheel.lineStyle(2, 0x658a90, .65).lineBetween(CX, CY, x, y);
    symbol(wheel, i, x, y);
  }
  wheel.fillStyle(0x9bbfb6).fillCircle(CX, CY, 8).fillStyle(0x203a44).fillCircle(CX, CY, 4);
  // Every point is judged as its center crosses this fixed six-o'clock marker.
  const near = progress > .78;
  g.lineStyle(near ? 4 : 2, near ? 0xffe3a3 : 0x87afa6).lineBetween(CX, CY + RADIUS - 25, CX, CY + RADIUS + 21);
  g.fillStyle(0xffdf94).fillTriangle(CX, 304, CX - 7, 316, CX + 7, 316);
  g.lineStyle(2, 0x52757a).lineBetween(70, 352, 570, 352);
}

export function drawRopePlayer(character, marks, player, local, slots, now, controls) {
  const group = player.alive ? slots.jumpers : slots.pullers;
  const index = group.indexOf(player.id);
  const spread = Math.min(45, 462 / Math.max(1, group.length - 1));
  const x = CX + (index - (group.length - 1) / 2) * spread;
  const ground = player.alive ? 352 : 386;
  const lift = player.alive ? jumpHeight(controls.visualJumpAt(player), now) * 46 : 0;
  marks.fillStyle(0x081820, .7).fillEllipse(x, ground + 1, 24 - lift / 5, 5);
  character.container.setPosition(x, ground - lift).setRotation(0).setScale(player.alive ? 1 : .7)
    .setDepth(ground + Number(local)).setAlpha(player.connected ? 1 : .5);
  character.ring.setVisible(local);
  character.label.setVisible(local).setPosition(0, -38).setText('YOU');
  if (player.alive) for (let i = 0; i < STRIKES_OUT; i++) {
    marks.fillStyle(i < player.ropeDings ? 0xff8b76 : 0x45656c).fillCircle(x + (i - 1) * 7, ground + 8, 2.5);
  }
}
