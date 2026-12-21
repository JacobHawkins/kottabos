import { pose } from './crew.js';
import { jumpCue } from './jump-cue.js';
import { fieldSurface, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK, pillar, ridge } from './landscape.js';
import { jumpHeight, STRIKES_OUT, WHEEL_POINTS } from '../shared/rope.js';

export const COURT_WIDTH = 640;
export const COURT_HEIGHT = 400;
const CX = 320, CY = 134, RADIUS = 108;
const STEP = 2 * Math.PI / WHEEL_POINTS;
const JEWELS = ['#ffad49', '#64fce0', '#ff7892', '#bdabff'];
const GLYPHS = [
  ['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx', '..xxx..', '..xxx..', '...x...'],
  ['..xxx..', '.xxxxx.', 'xx...xx', 'xx...xx', 'xx...xx', '.xxxxx.', '..xxx..'],
  ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...', '...x...'],
  ['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'],
];

function temple(p, width, height) {
  const { box, oval, stamp } = p;
  box('#755892', 0, 0, width, height);
  for (const [y, color] of [[20, '#a3678b'], [42, '#d5727c'], [68, '#fb9367'], [89, '#ffb566']]) {
    box(color, 0, y, width, 100);
  }
  oval('#ffcd6d', 67, 64, 20);
  oval(CREAM, 67, 64, 18);
  for (const [x, y] of [[5, 21], [42, 37], [264, 31], [206, 70], [254, 59]]) {
    box('#ffd284', x, y, 40, 2);
    box('#faa080', x + 9, y - 3, 20, 3);
    box('#ffd284', x + 18, y - 6, 7, 4);
    box('#ffcb92', x - 13, y + 5, 28);
  }
  ridge(p, width, 120, 46, ['#aa4d69', '#d46065', '#ed815f'], 16);
  ridge(p, width, 140, 48, ['#523759', '#773f68', '#98496c'], 83);
  box('#33264e', 0, 124, width, 76);
  for (const x of [11, 77, 243, 309]) {
    pillar(p, x, 139, 121);
    box('#783043', x - 6, 24, 13, 43);
    box('#e4404f', x - 4, 24, 9, 40);
    box(GOLD, x - 4, 26, 9, 2);
    stamp(GLYPHS[3], { x: CREAM }, x - 3, 40);
    box(GOLD, x - 4, 60, 9, 2);
  }
  for (let i = 0; i < 5; i++) {
    const y = 134 + i * 14;
    for (let x = i % 2 ? -16 : 0; x < width; x += 32) {
      box(INK, x, y, 32, 14);
      box('#653958', x, y + 1, 31, 12);
      box(i < 3 ? '#b86561' : '#924457', x, y + 1, 31, 9);
      box('#e89769', x, y + 1, 31);
      box('#ecae69', x + 3, y + 2, 11);
      box('#5c314e', x + 7, y + 6, 4);
    }
  }

  const cx = CX / 2, cy = CY / 2;
  oval('#29183877', cx, cy + 4, 66);
  for (const [radius, color] of [[66, INK], [65, CREAM], [64, '#9d4740'], [63, GOLD], [61, '#442442'],
    [60, '#2e3156'], [48, INK], [47, '#b96a41'], [46, CREAM], [45, '#196075'],
    [42, '#1c4c69'], [40, '#28647b'], [39, '#1c4c69'], [28, '#19415b']]) {
    oval(color, cx, cy, radius);
  }
  for (let i = 0; i < 64; i++) {
    const a = i * STEP / 8, x = Math.cos(a), y = Math.sin(a);
    box('#5e3043', cx + x * 62, cy + y * 62, 1, 2);
    box('#ab8153', cx + x * 57, cy + y * 57, 1, 2);
    box('#62a297', cx + x * 37, cy + y * 37);
  }
  for (const x of [21, 299]) {
    pillar(p, x, 174, 29);
    box(INK, x - 9, 141, 19, 5);
    box(GOLD, x - 8, 142, 17);
    box('#a05447', x - 7, 143, 15, 2);
    oval('#ffaa2b33', x, 135, 20);
  }
  const restore = p.copy();
  return (rotation, now) => {
    restore();
    const beat = sceneryFrame(now, 100);
    for (const x of [21, 299]) {
      for (let y = 0; y < 13; y++) {
        const drift = Math.sin((beat + y + x) * .63) * y / 4;
        const radius = Math.round((13 - y) * .45);
        box('#ff4b27', x - radius + drift, 140 - y, radius * 2 + 1);
        if (radius > 1) box(GOLD, x - radius + drift + 1, 140 - y, radius * 2 - 1);
        if (radius > 3) box(CREAM, x - radius + drift + 3, 140 - y, radius * 2 - 5);
      }
      for (let i = 0; i < 6; i++) {
        const t = (beat * 2 + i * 13) % 20;
        box(i % 2 ? GOLD : CREAM, x + 5 * Math.sin(t + i), 133 - t);
      }
    }
    for (let i = 0; i < WHEEL_POINTS; i++) {
      const dx = Math.cos(rotation + i * STEP), dy = Math.sin(rotation + i * STEP);
      const x = cx + dx * RADIUS / 2, y = cy + dy * RADIUS / 2;
      for (let distance = 4; distance < 49; distance++) {
        const rx = cx + dx * distance, ry = cy + dy * distance;
        const size = Math.max(1, Math.ceil((39 - distance) / 6));
        box('#975343', rx - size, ry - size, size * 2, size * 2);
        box(GOLD, rx - size, ry - size, size * 2 - 1, size);
        box(CREAM, rx - size, ry - size, 2);
      }
      const color = JEWELS[i % 4];
      oval(INK, x, y + 1, 10);
      oval(color, x, y, 9);
      oval(INK, x, y, 7);
      stamp(GLYPHS[i % 4], { x: color }, Math.round(x) - 3, Math.round(y) - 3);
    }
    oval(INK, cx, cy, 9);
    oval(GOLD, cx, cy, 8);
    oval('#e26d42', cx, cy, 6);
    oval('#ffbe43', cx - 1, cy - 1, 4);
    box(CREAM, cx - 3, cy - 3, 3, 2);
  };
}

const words = { ready: 'READY', jump: 'JUMP!', air: 'IN AIR', clear: 'NICE!', miss: 'MISS', wait: 'WAIT' };
const navy = 0x211934, mint = 0x69ffce;

export function createJumpGuide(scene, button, chime) {
  const text = scene.add.text(CX, CY - 6, '', {
    fontFamily: 'PlayBlast, monospace', fontSize: '31px', fontStyle: 'bold',
  }).setOrigin(.5).setDepth(3).setVisible(false);
  let swing, clock, latency, sounded, previous;
  let lastChime = -Infinity;
  return (state, session, controls, now) => {
    let prompt = null;
    const player = controls.me;
    if (state?.phase === 'playing' && session.connection === 'connected' && player) {
      if (swing !== state.ropeSwing) {
        swing = state.ropeSwing;
        clock = now;
        latency = session.latency;
        sounded = false;
      }
      // Never back up the meter when the next network sample arrives.
      clock = Math.max(clock, now);
      prompt = jumpCue(state, player, clock, controls.visualJumpAt(player), latency);
    } else {
      swing = null;
      lastChime = -Infinity;
    }
    const kind = prompt?.kind;
    if (kind !== previous) {
      previous = kind;
      text.setVisible(Boolean(prompt));
      if (prompt) {
        text.setText(words[kind]).setColor(kind === 'jump' ? '#69ffce' : kind === 'miss' ? '#ff9385' : '#fff3c2');
        button.dataset.cue = kind;
      } else delete button.dataset.cue;
    }
    if (kind === 'jump' && !sounded) {
      sounded = true;
      // Stacked boosts can bring several contacts within one jump.
      if (clock - lastChime >= 400) {
        lastChime = clock;
        chime();
      }
    }
    return prompt;
  };
}

function drawMeter(g, { kind, fill }) {
  const jump = kind === 'jump';
  const color = jump ? mint : kind === 'miss' ? 0xff9385 : 0xffcb60;
  // A stepped bezel fits inside the rotating jewels even on small phones.
  g.fillStyle(navy).fillRect(CX - 76, CY - 28, 152, 60).fillRect(CX - 70, CY - 34, 140, 72);
  g.fillStyle(color).fillRect(CX - 70, CY - 31, 140, 62).fillRect(CX - 73, CY - 27, 146, 54);
  g.fillStyle(navy).fillRect(CX - 67, CY - 28, 134, 56).fillRect(CX - 70, CY - 24, 140, 48);
  g.fillStyle(0x514260).fillRect(CX - 60, CY + 14, 120, 8);
  g.fillStyle(color).fillRect(CX - 60, CY + 14, 2 * Math.round(fill * 60), 8);
  if (jump) {
    for (const side of [-1, 1]) {
      const x = CX + side * 56;
      for (let i = 0; i < 4; i++) g.fillRect(x - 2 - i * 2, CY - 16 + i * 2, 4 + i * 4, 2);
      g.fillRect(x - 3, CY - 8, 6, 10);
    }
  }
}

export function drawCourt(g, wheel, state, now, prompt) {
  const progress = Math.max(0, Math.min(1, (now - state.ropeStartMs) / (state.ropeHitMs - state.ropeStartMs)));
  const rotation = Math.PI / 2 + STEP * ((state.ropeSwing - 1) % WHEEL_POINTS + progress);
  const paint = fieldSurface(g.scene, 'temple', temple);
  paint(rotation, now);
  if (prompt) drawMeter(wheel, prompt);
  const jump = prompt?.kind === 'jump', y = CY + RADIUS;
  const ink = jump ? mint : 0xffb336;
  g.fillStyle(0x29163a).fillRect(CX - 6, y - 35, 12, 12).fillRect(CX - 6, y + 19, 12, 12);
  g.fillStyle(ink).fillRect(CX - 2, y - 34, 4, 13).fillRect(CX - 2, y + 19, 4, 13);
  for (let i = 0; i < 6; i++) {
    g.fillStyle(0x29163a).fillRect(CX - 2 * i - 4, y + i * 2 + 18, 4 * i + 8, 6);
  }
  for (let i = 0; i < 6; i++) {
    g.fillStyle(ink).fillRect(CX - 2 * i - 2, y + i * 2 + 20, 4 * i + 4, 2);
  }
  if (jump) {
    // Follow the incoming jewel clockwise to the fixed six o'clock notch.
    const angle = STEP * (1 - progress);
    const x = CX + Math.sin(angle) * RADIUS, jewelY = CY + Math.cos(angle) * RADIUS;
    wheel.lineStyle(7, navy).strokeCircle(x, jewelY, 23);
    wheel.lineStyle(4, mint).strokeCircle(x, jewelY, 23);
  }
}

export function drawRopePlayer(character, marks, player, local, slots, now, controls, state) {
  const group = player.alive ? slots.jumpers : slots.pullers;
  const index = group.indexOf(player.id);
  const gaps = Math.max(1, group.length - 1);
  const spread = player.alive ? Math.min(49, 462 / gaps) : Math.min(60, 544 / gaps);
  const x = CX + (index - (group.length - 1) / 2) * spread;
  const ground = player.alive ? 349 : 396;
  const lift = player.alive ? jumpHeight(controls.visualJumpAt(player), now) * 33 : 0;
  const winner = state.phase === 'results' && state.winnerIds.includes(player.id);
  const pulled = !player.alive && player.pulledSwing === state.ropeSwing;
  const hit = player.dingAtMs >= 0 && now - player.dingAtMs < 300;
  pose(character, winner ? 'cheer' : hit ? 'hit' : lift ? 'jump' : pulled ? 'push' : 'idle', now);
  if (pulled) marks.fillStyle(0xffd45a).fillRect(x - 12, ground - 34, 24, 3);
  marks.fillStyle(0x24152c, .74).fillEllipse(x, ground + 1, 30 - lift / 4, 6);
  character.container.setPosition(x, ground - lift).setRotation(0).setScale(player.alive ? .9 : .68)
    .setDepth(ground + Number(local)).setAlpha(player.connected ? 1 : .5);
  character.ring.setVisible(local);
  character.label.setVisible(local);
  if (local) {
    const label = character.label.setText('YOU');
    // Leave the timing notch clear at the apex of a centre jump. Boosters
    // use the space beside them so the label never covers a jumper's dings.
    const offset = (x - CX) / character.container.scaleX;
    const clearance = Math.max(0, 19 + label.width / 2 - Math.abs(offset));
    const shift = Math.min(1, Math.max(0, (lift - 4) / 10)) * clearance;
    if (player.alive) label.setPosition(offset < 0 ? -shift : shift, -56);
    else label.setPosition(40, -19);
  }
  if (player.alive) for (let i = 0; i < STRIKES_OUT; i++) {
    const pipX = x + (i - 1) * 10;
    marks.fillStyle(0x301c34).fillCircle(pipX, ground + 12, 5);
    marks.fillStyle(i < player.ropeDings ? 0xff6354 : 0xffe4a8).fillCircle(pipX, ground + 12, 3);
  }
}
