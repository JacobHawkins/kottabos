import { fieldSurface } from './field-surface.js';
import { jumpHeight, STRIKES_OUT, WHEEL_POINTS } from '../shared/rope.js';

export const COURT_WIDTH = 640;
export const COURT_HEIGHT = 400;
// The wheel sits above even the tallest jump, leaving the contact marker clear.
const CX = 320, CY = 133, RADIUS = 108;
const STEP = 2 * Math.PI / WHEEL_POINTS;
const INKS = [0xffb655, 0x69f1d7, 0xff8a98, 0xbfa6ff];

function symbol(g, index, x, y) {
  const ink = INKS[index % 4];
  g.fillStyle(0x221828).fillCircle(x, y + 1, 18);
  g.fillStyle(0x111831).fillCircle(x, y, 16).lineStyle(2, ink).strokeCircle(x, y, 15);
  g.fillStyle(ink);
  switch (index % 4) {
    case 0: g.fillTriangle(x, y - 9, x - 9, y + 6, x + 9, y + 6); break;
    case 1: g.fillRect(x - 7, y - 7, 14, 14); break;
    case 2: g.fillCircle(x, y, 8); break;
    case 3: g.fillRect(x - 3, y - 9, 6, 18).fillRect(x - 9, y - 3, 18, 6); break;
  }
}

function brazier(g, x, now) {
  // Chiseled limestone pedestal with a bronze fire bowl.
  g.fillStyle(0x51364b).fillRect(x - 12, 290, 24, 60).fillRect(x - 18, 340, 36, 12);
  g.fillStyle(0xbd8067).fillRect(x - 11, 296, 17, 44).fillRect(x - 17, 341, 31, 8);
  g.fillStyle(0xf8bc7c).fillRect(x - 11, 296, 4, 44).fillRect(x - 17, 340, 30, 3);
  g.fillStyle(0x703f46).fillRect(x - 4, 296, 3, 42).fillRect(x + 3, 296, 3, 42);
  g.fillStyle(0x512936).fillRect(x - 15, 286, 30, 9).fillRect(x - 10, 295, 20, 3);
  g.fillStyle(0xfbb063).fillRect(x - 17, 285, 34, 3).fillRect(x - 11, 293, 22, 2);
  const flicker = Math.round(4 * Math.sin(now / 110 + x));
  g.fillStyle(0xff7c28, .1).fillCircle(x, 273, 42 + flicker).fillCircle(x, 273, 25);
  g.fillStyle(0xff7432).fillTriangle(x - 12, 285, x + flicker, 254, x + 11, 285);
  g.fillStyle(0xffb032).fillTriangle(x - 8, 285, x + 10, 263 - flicker, x + 8, 285);
  g.fillStyle(0xffffb5).fillTriangle(x - 6, 285, x - flicker, 268, x + 5, 285);
  for (let i = 0; i < 5; i++) {
    const t = (now / 25 + 13 * i) % 52;
    g.fillStyle(0xffdb80, 1 - t / 52).fillRect(x + 10 * Math.sin(t / 10 + i), 270 - t, 2, 2);
  }
}

// Paint the stationary bronze casing and stone steps into the same reusable
// scenery texture as the field games. The markers and spokes remain live.
function astrolabe(ctx, stone) {
  ctx.fillStyle = '#1e153638';
  ctx.fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);
  ctx.fillStyle = '#37263b';
  ctx.fillRect(0, 331, COURT_WIDTH, 69);
  for (let row = 0; row < 3; row++) {
    const y = 332 + row * 22;
    for (let i = -1; i < 10; i++) {
      const x = i * 64 + (row % 2) * 32;
      if (stone) ctx.drawImage(stone, 192 * (i & 1), 192, 192, 100, x, y, 63, 16);
      ctx.fillStyle = ['#b17c6b32', '#6433458a', '#261632cc'][row];
      ctx.fillRect(x, y, 63, 16);
      ctx.fillStyle = '#f6c98199';
      ctx.fillRect(x, y, 63, 1);
    }
  }
  ctx.translate(CX, CY);
  const circle = radius => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
  };
  const bronze = ctx.createLinearGradient(-110, -90, 115, 95);
  ['#ffe899', '#944930', '#f3bc69', '#854332', '#f8d998'].forEach((shade, i) => bronze.addColorStop(i / 4, shade));
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.shadowColor = '#100c29';
  circle(129);
  ctx.fillStyle = bronze;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  circle(120);
  ctx.fillStyle = '#121b31';
  ctx.fill();
  circle(90);
  const dial = ctx.createRadialGradient(-32, -48, 0, 0, 0, 90);
  dial.addColorStop(0, '#496877');
  dial.addColorStop(.6, '#264256');
  dial.addColorStop(1, '#17243c');
  ctx.fillStyle = dial;
  ctx.fill();
  for (const [radius, width, color] of [[128, 1, '#ffdd97'], [123, 2, '#54263a'],
    [95, 3, bronze], [90, 1, bronze], [72, 1, '#718087']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    circle(radius);
    ctx.stroke();
  }
  ctx.fillStyle = '#d7b679';
  for (let i = 0; i < 64; i++) {
    ctx.fillRect(-.75, 117, 1.5, i % 4 ? -6 : -15);
    ctx.fillRect(-1, 83, 2, 2);
    ctx.rotate(STEP / 8);
  }
}

export function drawCourt(g, wheel, state, now) {
  const progress = Math.max(0, Math.min(1, (now - state.ropeStartMs) / (state.ropeHitMs - state.ropeStartMs)));
  const rotation = Math.PI / 2 + STEP * ((state.ropeSwing - 1) % WHEEL_POINTS + progress);
  const textures = g.scene.textures;
  fieldSurface(g.scene, 'astrolabe', ctx => astrolabe(ctx, textures.exists('stone') && textures.get('stone').getSourceImage()));
  for (const x of [42, 598]) brazier(g, x, now);
  for (let i = 0; i < WHEEL_POINTS; i++) {
    const angle = rotation + i * STEP;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const x = CX + dx * RADIUS, y = CY + dy * RADIUS;
    const tipX = CX + dx * 72, tipY = CY + dy * 72;
    wheel.lineStyle(2, 0xd2a36b, .8).lineBetween(CX, CY, x, y);
    // Gilded and shaded halves of each compass point.
    wheel.fillStyle(0xeab367).fillTriangle(CX, CY, tipX, tipY, CX - dy * 13, CY + dx * 13);
    wheel.fillStyle(0x9a563e).fillTriangle(CX, CY, tipX, tipY, CX + dy * 13, CY - dx * 13);
    symbol(wheel, i, x, y);
  }
  wheel.fillStyle(0x4e2837).fillCircle(CX, CY, 17);
  wheel.fillStyle(0xffc354).fillCircle(CX, CY, 13);
  wheel.fillStyle(0xfff6ba).fillCircle(CX - 3, CY - 3, 7);
  // Each point is judged when its center crosses this fixed six-o'clock mark.
  const near = progress > .78, y = CY + RADIUS;
  g.lineStyle(near ? 5 : 2, near ? 0xffffbb : 0xf1ac57).lineBetween(CX, y - 35, CX, y + 21);
  g.fillStyle(0x371732).fillTriangle(CX, y + 14, CX - 15, y + 34, CX + 15, y + 34);
  g.fillStyle(near ? 0xffffbb : 0xf1ac57).fillTriangle(CX, y + 17, CX - 11, y + 32, CX + 11, y + 32);
  if (near) wheel.lineStyle(3, 0xffffbb).strokeCircle(CX, y, 20);
}

export function drawRopePlayer(character, marks, player, local, slots, now, controls) {
  const group = player.alive ? slots.jumpers : slots.pullers;
  const index = group.indexOf(player.id);
  const spread = Math.min(49, 462 / Math.max(1, group.length - 1));
  const x = CX + (index - (group.length - 1) / 2) * spread;
  const ground = player.alive ? 349 : 396;
  const lift = player.alive ? jumpHeight(controls.visualJumpAt(player), now) * 33 : 0;
  marks.fillStyle(0x24152c, .74).fillEllipse(x, ground + 1, 30 - lift / 4, 6);
  character.container.setPosition(x, ground - lift).setRotation(0).setScale(player.alive ? .9 : .68)
    .setDepth(ground + Number(local)).setAlpha(player.connected ? 1 : .5);
  character.ring.setVisible(local);
  character.label.setVisible(local && player.alive && lift < 12).setPosition(0, -53).setText('YOU');
  if (player.alive) for (let i = 0; i < STRIKES_OUT; i++) {
    const pipX = x + (i - 1) * 10;
    marks.fillStyle(0x301c34).fillCircle(pipX, ground + 12, 5);
    marks.fillStyle(i < player.ropeDings ? 0xff6354 : 0xffe4a8).fillCircle(pipX, ground + 12, 3);
  }
}
