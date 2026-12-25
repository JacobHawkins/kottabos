import { LUNGE_MS, WARNING_MS, diveDepth, diveTime } from '../shared/dive.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

const digits = ['111101101101111', '010110010010111', '111001111100111', '111001111001111',
  '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
const ROW_HEIGHT = 35;
const lineY = depth => Math.round(60 + depth * ROW_HEIGHT);

function number(p, value, x, y, color) {
  const chars = String(value);
  let left = x - 4 * chars.length + 1;
  for (const digit of chars) {
    [...digits[digit]].forEach((bit, i) => {
      if (bit === '1') p.box(color, left + 2 * (i % 3), y - 5 + 2 * Math.floor(i / 3), 2, 2);
    });
    left += 8;
  }
}

function pearl(p, x, y) {
  p.oval(INK, x, y + 1, 6, 6);
  p.oval('#7783e3', x, y, 5);
  p.oval('#badfff', x, y - 1, 4);
  p.box('#ffffea', x - 3, y - 3, 3, 3);
}

function reef(p, w, h) {
  const { box, oval, stamp } = p, random = scatter(197);
  // Water darkens one band per pearl row. Paint the cliffs and caustics once.
  box('#ffc578', 0, 0, w, h);
  box('#fc8b67', 0, 0, w, 15);
  box('#ffa664', 0, 15, w, 10);
  oval('#fff6b3', 300, 33, 24);
  for (const [x, y] of [[63,18], [240,11], [362,26]]) {
    oval('#fff3ce', x, y, 20, 3);
    oval('#fff3ce', x + 7, y - 3, 8, 4);
    box('#ffdf9d', x - 28, y + 3, 56, 2);
  }
  for (let x = 0; x < w; x += 7) {
    const top = 34 - Math.round(7 * Math.cos(x / 34)) - random(4);
    box('#ba706a', x, top, 7, 48 - top);
  }
  for (let x = 0; x < w; x += 4) {
    const top = 41 - Math.round(3 * Math.cos(x / 18)) - random(4);
    box('#6b5073', x, top, 4, 48 - top);
  }
  stamp(['.......X.....','......XX.....','.....X.X.....','....XW.X.....','...XWW.XWW...',
    '..XWWW.XWWW..','.XWWWW.XWWWW.','.......X.....','RRRRRRRRRRRRR','.XXXXXXXXXXX.','..XXXXXXXXX..'],
  { X: INK, R: '#ed6747', W: CREAM }, 137, 22, 2);
  const bands = ['#128fa9', '#146f99', '#155789', '#194778', '#213466', '#242450', '#211e43'];
  bands.forEach((shade,i) => box(shade, 0, 43 + ROW_HEIGHT*i, w, i === bands.length-1 ? h : ROW_HEIGHT));
  box('#45d1c6', 0, 43, w, 9);
  for (let i = 0; i < 125; i++) box(i%2 ? '#a8fff2' : '#268fad', random(w), 42+random(9), 4+random(11));
  for (let y = 53; y < h; y++) {
    for (const x of [14, 114, 222, 250, 370]) {
      box('#89ffef14', x - (y-52)*.38, y, 8 + (y-50)*.14);
    }
  }
  for (let i=0; i<600; i++) box('#b6fff432', random(w), 54+random(h-54), 1 + random(3));
  for (const side of [0, w]) {
    for (let y = h; y > 75; y -= 12) {
      const r = 6 + random(11) + Math.max(0, y - 235) * .48;
      oval('#112648', side, y, r, 10);
      oval('#285177', side, y-3, r-3, 6);
      oval('#347f92', side, y-7, r-5, 2);
    }
  }
  for (let x = 0; x < w; x += 5) {
    const y = h-11 + Math.round(5*Math.sin(x*.06)) - random(4);
    box('#825077', x, y, 5, h-y);
    box('#db7874', x, y, 5, 4);
    box('#ffb474', x, y, 5, 2);
    if (random(3)) continue;
    const color = ['#2db9a7','#ff746e','#a88de7'][random(3)];
    for (let j = -1; j<=1; j++) {
      const v = y-5-random(24);
      box(color, x+j*4,v,3,y-v);
      box('#fffac272', x+j*4,v,3,3);
      box(color, x+j*4-2,v+6,7,2);
    }
  }
  const restore = p.copy();
  return (state, now, localId) => {
    restore();
    const beat = sceneryFrame(now, 95);
    for (let i = 0; i < 12; i++) {
      const x = (beat + i*17 + Math.floor(i/4)*83) % (w+20)-10;
      const y = 114 + Math.floor(i/4)*75 + Math.round(Math.sin(i*3.7+beat*.18)*4);
      oval('#7bebe64d', x, y, 4, 2);
      box('#7bebe64d', x-6, y-1, 2, 3);
    }
    const players = Object.values(state.players).filter(t => t.participating);
    const xAt = lane => Math.round(w/2 + (lane - (state.laneCount-1)/2)*Math.min(76,328 / Math.max(1,state.laneCount-1)));
    for (let i = 1; i <= 5; i++) {
      const y = lineY(i);
      for (let x = 26; x < w-30; x+=6) box('#acfffe46', x, y, 3);
      box('#101937c9', 11, y-8, 16, 16);
      number(p, i, 19, y, '#8ff5ea');
      box(INK,w-35,y-8,30,17);
      box(GOLD,w-32,y-1,6,2);
      box(GOLD,w-30,y-3,2,6);
      number(p,i,w-16,y,CREAM);
      for (const t of players) {
        if (t.diveStatus === 'diving' && diveTime(state) < 1000*i) pearl(p, xAt(t.lane), y);
      }
    }
    // Keep swimmers visible over the open jaws until the server reports the snap.
    if (state.dive.biteAt >= 0) shark(p, now - state.dive.biteAt, w, state.gameStage === 'splash');
    for (const t of players) diver(p, t, state, now, xAt(t.lane), beat, t.id === localId);
  };
}

function diver(p, t, state, now, x, beat, local) {
  const { oval, box, stamp } = p;
  const y = lineY(diveDepth(state, t, now));
  const fin = (beat + t.lane) % 2;
  if (local) {
    oval(CREAM, x,y,15,15);
    oval('#298cac', x,y,13,13);
    box(INK,x-14,y-27,28,11);
    stamp(['X.X.XXX.X.X','X.X.X.X.X.X','.X..X.X.X.X','.X..X.X.X.X','.X..XXX.XXX'],{ X: CREAM },x-11,y-27,2);
  }
  if (t.diveStatus === 'bitten') {
    const spill = (now - state.dive.biteAt) / 650;
    if (spill < 1) {
      for (const side of [-1, 1]) pearl(p, x + side * (6 + 10 * spill), y + 65 * spill ** 2 - 8);
    }
    oval(INK, x, y, 13);
    oval(t.color, x, y, 11);
    oval('#a82646', x, y, 9);
    stamp(['X...X','.X.X.','..X..','.X.X.','X...X'], { X: CREAM }, x-7, y-7, 3);
    return;
  }
  for (const s of [-1,1]) {
    box(INK,x+s*4-3,y+9+fin*s,7,5);
    box(t.color,x+s*4-2,y+10+fin*s,5,3);
    box(INK,x+s*9-2,y+3-fin*s,5,5);
    box(t.color,x+s*9-1,y+4-fin*s,3,3);
  }
  oval(INK,x,y,10,11);
  oval(t.color,x,y-1,9,9);
  box(INK,x-8,y-5,17,10);
  box('#3b5176',x-6,y-4,13,7);
  box('#a5ffff',x-5,y-3,5,2);
  box(CREAM,x-3,y-1,2,3);
  box(CREAM,x+3,y-1,2,3);
  box(GOLD,x-2,y+6,5,3);
  if (y>90) {
    for (let i=0;i<3;i++) {
      const rise = (beat*2 + 12*i) % 35;
      oval('#fbffffa3',x+11+Math.sin(rise*.3)*2,y-rise,1+i%2);
    }
  }
  if (t.diveStatus === 'banked') {
    box('#124250',x-12,y+17,24,15);
    number(p,t.fieldScore,x,y+24,'#91ffac');
  }
}

const mirror = rows => rows.map(row => row + [...row].reverse().join(''));
const face = mirror([
  '.................X', '................XS', '...............XSS',
  '.............XXXXX', '...........XXHHHHH', '.........XXHHSSSSS',
  '........XHSSSSSSSS', '.......XSSXXSSSSSS', '......XSSXRRXXSSXS',
  '.....XSSSSXXXXXSSS', '....XSSSWWWWWWWWWW', '...XSSWWXXXXXXXXXX',
  '..XSSWWXWWWWWWWWWW', '.XSSXWWXRWWRWWRWWR', 'XSS.XWWXRRWRRWRRWR',
]);
const jaw = mirror([
  '....XWWXRWRRWRRWRR', '....XWWXWWRWWRWWRW', '.....XWWXWWWWWWWWW',
  '......XWWXXXXXXXXX', '.......XXWWWWWWWWW', '.........XXXWWWWWW', '............XXXXXX',
]);
const skin = { X: INK, S: '#799bc7', H: '#afdaf7', W: '#fff6da', R: '#d53450' };
const warning = ['XXX.X.X.XXX.XXX.X.X...X','X...X.X.X.X.X.X.X.X...X','XXX.XXX.XXX.XX..XX....X',
  '..X.X.X.X.X.X.X.X.X....','XXX.X.X.X.X.X.X.X.X...X'];
const bite = ['XX..XXX.XXX.XXX...X','X.X..X...X..X.....X','XX...X...X..XXX...X',
  'X.X..X...X..X......','XX..XXX..X..XXX...X'];

function shark({ stamp, box }, elapsed, width, snapped) {
  if (elapsed > 870) return;
  const x = width / 2;
  // Watch from below row five, open wide on the way up, then close on impact.
  const rise = Math.max(0, Math.min(1, 1 + elapsed / LUNGE_MS));
  const retreat = Math.max(0, (elapsed - 320) / 550);
  const y = 254 - 144 * rise + 206 * retreat ** 2;
  const scale = 2 + Math.round(2 * rise);
  const gap = snapped ? 0 : Math.round(6 * scale * rise);
  const hinge = y + face.length * scale;
  box(INK, x - scale*14, hinge, scale*28, gap);
  box(skin.W, x - scale*13, hinge, scale*26, gap);
  box(INK, x - scale*11, hinge, scale*22, gap);
  box(skin.R, x - scale*10, hinge, scale*20, gap);
  stamp(face, skin, x - 18*scale, y, scale);
  stamp(jaw, skin, x - 18*scale, hinge + gap, scale);

  const label = snapped ? bite : warning;
  const left = Math.max(0, -elapsed / WARNING_MS) * width;
  box(INK, 0, 0, width, 5);
  box(GOLD, x - left / 2, 0, left, 4);
  box(INK, x - 44, 6, 88, 25);
  box(snapped ? '#a82646' : '#d1453f', x - 42, 8, 84, 21);
  stamp(label, { X: CREAM }, x - label[0].length * 1.5, 11, 3);
}

export function drawDive(g, state, pad, now, localId) {
  fieldSurface(g.scene, 'dive', reef)(state, now, localId);
}
