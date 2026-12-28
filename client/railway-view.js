import { aligned, approaching, CROSSING, junctionAt, redAt, trainAt } from '../shared/railway.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK, ridge } from './landscape.js';

const MINT = '#90ffd9';
const X = progress => 17 + 294 * progress;
const forkWidth = 20;

function token(p, x, y, red) {
  const heart = ['.kkk.kkk.', 'kwwwkrrrk', 'kwrrrrrrk', 'krrrrrrrk',
    '.krrrrrk.', '..krrrk..', '...krk...', '....k....'];
  const gem = ['....k....','...kwk...', '..kwwbk..', '.kwwbbbk.', 'kwwbbbbbk',
    '.kbbbdkk.', '..kbddk..','...kdk...','....k....'];
  p.stamp(red ? heart : gem, { k: INK, w: '#fffbe6', r: '#ff3547', b: '#35dcff', d: '#4573ee' }, x - 4, y - 4);
}

function landscape(p, w, h) {
  const { box, oval } = p, rand = scatter(44);
  box('#488499', 0, 0, w, h);
  box('#8cc6bc', 0, 14, w, 60);
  box('#ffca8b', 0, 56, w, 56);
  oval('#ffeaab', 263, 60, 34);
  for (let i = 0; i < 32; i++) {
    const x = rand(w), y = 23 + rand(42);
    box('#fff6d7', x, y, 8 + rand(28), rand(3) + 1);
    box('#fff6d7', x + 6, y - 2, 6 + rand(12), 3);
  }
  ridge(p, w, 95, 40, ['#ae6670', '#d67f69', '#fab77e'], 980);
  ridge(p, w, 122, 46, ['#653f63', '#824359', '#d47b60'], 912);
  box('#502f50', 0, 118, w, h);
  for (let i = 0; i < 48; i++) {
    const x = rand(w), y = 110 + rand(86);
    box('#704056', x, y, 15 + rand(50), 3 + rand(6));
    box('#94525c', x, y, 20, 1);
  }
  box('#264b64', 0, h - 38, w, 38);
  for (let x = 0; x < w; x += 43) {
    const y = 96 + rand(33);
    box(INK, x - 5, y, 21, h - y - 22);
    box('#883851', x - 4, y, 19, h - y - 25);
    box('#ba5551', x - 4, y, 5, h - y - 25);
    for (let j = y; j < h - 23; j += 10) box('#59294a', x - 5, j, 21, 2);
    box(INK, x - 8, y, 25, 8);
    box('#f29058', x - 7, y + 1, 23, 3);
    oval('#162c46', x + 4, h - 24, 17, 4);
  }
  for (const x of [-6, w - 30]) {
    for (let y = 80; y < h; y += 10) {
      const k = rand(12);
      box(INK, x - k, y, 42, 11);
      box('#aa534e', x - k + 1, y, 40, 9);
      box('#ec7952', x - k + 2, y, 34, 4);
      box('#ffd983', x - k + 1, y, 38, 2);
    }
  }
  return p.copy();
}

function engine(p, x, y, red, beat) {
  const { box, oval } = p;
  for (let i = 0; i < 4; i++) {
    const r = (beat + i * 3) % 12;
    oval('#fff5d6be', x + 3 - r * 2, y - 16 - r, 1 + r * .4);
  }
  box(INK, x - 14, y - 15, 14, 15);
  box(red ? '#e74237' : '#2283da', x - 13, y - 14, 12, 13);
  box(INK, x - 16, y - 17, 18, 4);
  box(GOLD, x - 15, y - 16, 16, 1);
  box(INK, x, y - 10, 13, 9);
  box('#567293', x, y - 9, 11, 6);
  box(CREAM, x, y - 9, 11);
  for (const dx of [2, 8]) box('#df8842', x + dx, y - 9, 2, 7);
  box(INK, x + 4, y - 15, 5, 6);
  box(INK, x + 3, y - 16, 7, 2);
  box(GOLD, x + 13, y - 7, 2, 3);
  token(p, x - 7, y - 8, red);
  for (const dx of [-9, 1, 9]) {
    oval(INK, x + dx, y, 4);
    oval('#b5553d', x + dx, y, 3);
    box(CREAM, x + dx + (beat % 2), y - 1, 1, 2);
  }
  box('#a6d2d0', x - 9, y + beat % 2, 18);
}

function rail(p, x, y, lit, i) {
  p.box(INK, x, y - 4, 1, 9);
  if (i % 4 < 2) p.box('#ae5e42', x, y - 4, 1, 9);
  p.box(lit ? GOLD : '#8d8aa0', x, y - 2);
  p.box(lit ? CREAM : '#b2a7a5', x, y + 2);
}

function line(p, y, height, state, train, lineIndex, id, now, pad) {
  const { box, oval, text } = p;
  const r = state.railway, count = train.switches.length;
  const myIndex = train.switches.findIndex(s => s.id === id);
  const local = myIndex !== -1;
  const gap = Math.min(24, Math.floor(height / 4));
  const pos = trainAt(r, train, now), beat = sceneryFrame(now, 95);
  const warn = approaching(r, train, now);
  const stopX = X(CROSSING);
  if (local && r.trains.length > 1) {
    box('#2820444d', 0, y - height / 2, 336, height);
    box('#a4ffddab', 0, y - height / 2, 336);
  }
  if (train.crossing) {
    box(INK, stopX - 6, y - height / 2, 13, height);
    for (let k = -height / 2; k < height / 2; k += 5) box('#b25c42', stopX - 5, y + k, 11, 3);
    for (const d of [-3, 3]) box('#dbb295', stopX + d, y - height / 2, 2, height);
  }
  const levers = train.switches.map((_, i) => Math.round(X(junctionAt(i, count))));
  const dy = x => Math.max(0, Math.min(1, (forkWidth - Math.abs(x - forkWidth)) / 14)) * gap;
  for (let x = 0; x < 336; x++) {
    const i = levers.findIndex(u => x >= u && x <= u + 2 * forkWidth);
    if (i < 0) rail(p, x, y, true, x);
    else for (const d of [-1, 1]) rail(p, x, y + d * dy(x - levers[i]), train.switches[i].down === (d > 0), x);
  }
  for (const [i, s] of train.switches.entries()) {
    const x = levers[i], mine = s.id === id, d = s.down ? 1 : -1;
    const passed = train.cleared > i;
    const lit = passed ? '#79a4a9' : aligned(train, i) ? MINT : GOLD;
    for (const a of [-1, 1]) {
      const v = y + a * gap;
      oval(INK, x + 20, v, 8);
      oval(a === d ? lit : '#615577', x + 20, v, 7);
      token(p, x + 20, v, s.redBelow === (a === 1));
    }
    if (mine) {
      oval(GOLD, x, y, 13);
      oval(INK, x, y, 11);
    }
    oval(INK, x, y, 9);
    oval(state.players[s.id]?.color ?? '#a292ac', x, y, 8);
    oval(INK, x, y, 6);
    text(d === 1 ? '↓' : '↑', x, y, lit);
    if (mine || s.flaggedUntil > now) {
      const msg = s.flaggedUntil > now ? '!' : pad && !passed ? 'A' : 'YOU';
      box(INK, x - 11, y - gap - 7, 22, 12);
      text(msg, x, y - gap - 1, s.flaggedUntil > now ? '#ff7777' : GOLD);
    }
  }
  // A working station with an enamel sign for each stop.
  for (const x of train.express ? [stopX, 314] : [314]) {
    const v = y - (height > 90 ? 41 : 23);
    box(INK, x - 10, v, 21, 18);
    box('#df9058', x - 9, v, 19, 17);
    for (let i = 0; i < 6; i++) box(i < 2 ? '#ffca63' : '#ac3545', x - 6 - i, v - 6 + i, 13 + i * 2);
    box(INK, x - 7, v + 1, 15, 14);
    token(p, x, v + 8, redAt(train, x === 314 ? 1 : 0));
  }
  if (train.crossing) {
    const t = now - (r.start + CROSSING * r.duration);
    if (Math.abs(t) < 920) {
      const v = y + t * height / 1800;
      box(INK, stopX - 8, v - 8, 17, 17);
      box('#e97b22', stopX - 7, v - 7, 15, 15);
      box(GOLD, stopX - 7, v - 7, 15, 3);
      text('!', stopX, v, INK);
    }
    if (warn || train.brake && t < 600) {
      box(INK, stopX - 22, y + 11, 45, 15);
      box(warn ? '#b33048' : '#187b71', stopX - 21, y + 12, 43, 13);
      text(warn ? pad && local ? 'B STOP' : 'STOP!' : 'HELD', stopX, y + 19, CREAM);
    }
  }
  const x = X(pos);
  const i = levers.findIndex(u => x >= u && x <= u + 2 * forkWidth);
  const v = y + (i < 0 ? 0 : (train.switches[i].down ? 1 : -1) * dy(x - levers[i]));
  const crash = r.crash === lineIndex;
  engine(p, x - 8, v - 2 - (crash ? 12 : 0), redAt(train, pos), beat);
  if (crash) {
    for (let i = 0; i < 10; i++) {
      const a = .628 * i, d = 15 + (beat + i) % 11;
      oval(i % 2 ? GOLD : '#ff6638', x + Math.cos(a) * d, v + Math.sin(a) * d, 3);
    }
    text('POW!', x, v + 5, CREAM);
  }
}

function paint(p, w, h) {
  const restore = landscape(p, w, h);
  return (state, time, id, pad) => {
    restore();
    const { trains } = state.railway;
    const now = state.gameStage === 'wreck' ? state.stageEndsMs - 1350 : time;
    const beat = sceneryFrame(time);
    for (let i = 0; i < 50; i++) p.box('#7ca5a6', (i * 93 + beat) % w, h - 36 + i * 71 % 36, 12);
    const height = 196 / trains.length;
    trains.forEach((train, i) => line(p, Math.round(22 + height * (i + .5)), height, state, train, i, id, now, pad));
    p.box(INK, 0, 0, w, 21);
    p.box('#b87847', 0, 20, w, 2);
    p.text('ROUTE ' + Math.min(5, state.team.done + 1), 34, 10, GOLD);
    for (let j = 0; j < 5; j++) {
      p.oval('#89576b', 76 + j * 12, 10, 5);
      p.oval(j < state.team.done ? MINT : '#342c52', 76 + j * 12, 10, 3);
    }
    const t = trains.find(t => t.switches.some(s => s.id === id)) || trains[0];
    if (!t) return;
    p.text(t.express ? 'TWO STOPS' : 'ONE STOP', 227, 10, CREAM);
    token(p, 277, 10, t.red);
    if (t.express) {
      p.text('→', 293, 10, GOLD);
      token(p, 309, 10, !t.red);
    }
    const win = state.gameStage === 'station';
    p.box(INK, 71, h - 20, 194, 17);
    p.text(win ? 'ALL CLEAR!' : state.gameStage === 'wreck' ? 'MIND THE SIGNALS!'
      : approaching(state.railway, t, time) ? 'CROSSING - STOP NOW!' : 'MATCH THE SYMBOL AT YOUR FORK',
    w / 2, h - 12, win ? MINT : CREAM);
  };
}

export function draw(g, state, pad, now, id, overlay, usingPad) {
  fieldSurface(g.scene, 'copper-canyon', paint)(state, now, id, usingPad);
}
