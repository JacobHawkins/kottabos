import { LEFT, RIGHT, SHIELD, SWORD, BRIDGE, PIT, GATE, LIMBS, LABELS } from '../shared/knight.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK, ridge } from './landscape.js';

const FLOOR = 173, MINT = '#79ffce', STEEL = '#879cc4', ICE = '#c5e0e6';
const SCARLET = '#ce3558', PLUM = '#502343', HONEY = '#e58a36';
const clamp = t => Math.max(0, Math.min(1, t));
const plume = [
  '.................#######........',
  '.........########aaaaaaa##......',
  '......###ahhhhhhhhhhhhaaaa#.....',
  '....##ahhhhhaaaaaaaaaaaadaa#....',
  '..##ahhhaaadddddddddaaaaadda#...',
  '.#ahhaaaddd#########ddaaaadda#..',
  '.#aaaddd###........###daaaadd#..',
  '#aadd###..............#daaadd#..',
  '#ad##..................##dddd#..',
  '###.....................##ddd#..',
];
const helm = [
  '..........########..........',
  '.......###ghhhhhhg###.......',
  '.....##gsssggggggsssg##.....',
  '....#gswwwwwswswwwwwssg#....',
  '...#gsswwwssswswsssssddg#...',
  '..#gssswssssswswsssssdddg#..',
  '..#gswssssssswswsssssdddg#..',
  '.#gsswssssssswswsssssdddgg#.',
  '.#gsssssssssswswsssssdddgg#.',
  '############################',
  '#gghhhhhhhhhhhhhhhhhhhhhggg#',
  '#g########################g#',
  '.#d####wwwww####wwwww####d#.',
  '.#d###wwwwwww##wwwwwww###d#.',
  '.#d###wwwwwww##wwwwwww###d#.',
  '.#d####wwwww####wwwww####d#.',
  '.#s######################s#.',
  '.#swsssssssswwwwwwwwwwwwws#.',
  '..#dsdd##ss##ss##ss##ssds#..',
  '..#ddsd##ss##ss##ss##ssd#...',
  '...#ddd##dd##dd##dd##dd#....',
  '....##ddddddddddddddd##.....',
  '......###############.......',
];
const metal = { '#': INK, g: HONEY, h: GOLD, s: ICE, w: '#fffce5', d: STEEL };
const boot = [
  '...###########....', '..#ghhhhhhhhhh#...', '..#gpppppppppg#...',
  '..#gpppppppppg#...', '...#ggggggggg#....', '...#swwwwsdss##...',
  '..#swwpppppppsg##.', '.#swwppppppppppg#.', '.#sppppppppppppg#.',
  '#gddddddddddddggg#', '#gggggggggggggggg#', '##################',
];

function turret({ box }, x, y, r) {
  box('#574574', x - r, y, r * 2 + 1, 130 - y);
  box('#aa7290', x - r + 1, y, r * 2 - 1, 130 - y);
  box('#ffd498', x - r + 1, y, r + 4, 130 - y);
  box('#ffe5a8', x - r + 2, y, 2, 130 - y);
  for (let dy = 8; y + dy < 128; dy += 14) {
    box('#764561', x - 4, y + dy, 4, 7);
    box(GOLD, x - 3, y + dy + 1, 2, 5);
    box('#bc8277', x - r + 1, y + dy + 6, 3);
    box('#d78c79', x + 2, y + dy - 2, 3);
  }
  box('#674771', x - r - 2, y - 2, 2 * r + 5, 6);
  box('#eaa387', x - r - 1, y - 1, 2 * r + 3, 3);
  box(CREAM, x - r - 1, y - 1, 2 * r);
  for (let i = 0; i <= r + 2; i++) {
    box('#514576', x - i, y - 2 * (r + 3 - i), 2 * i + 1, 2);
    box(i % 3 ? '#4575b2' : '#386194', x - i, y - 2 * (r + 3 - i), i + 1, 2);
    box('#8bd1e2', x - i, y - 2 * (r + 3 - i), 1, 2);
  }
}

function landscape(p, width, height) {
  const { box, oval } = p, random = scatter(187);
  const sky = ['#a66d87','#cb797e','#e78d76','#f39e71','#ffba76','#ffcd81','#ffe394'];
  sky.forEach((c, i) => box(c, 0, i * 14, width, height - i * 14));
  oval('#ffe096', 206, 82, 38);
  oval('#fff8c3', 206, 82, 32);
  for (let i = 0; i < 20; i++) {
    const x = random(width), y = 22 + random(68);
    oval('#ffd28f', x, y, 12 + random(18), 2);
    oval('#ffe5a7', x, y - 2, 4 + random(11), 3);
    box('#ffdfa1', x + 12, y + 4, 20);
  }
  ridge(p, width, 121, 37, ['#cf8182','#e8987a','#ffbd7b'], 77);
  ridge(p, width, 139, 40, ['#886486','#ae7284','#e1887b'], 211);
  // A hilltop keep with a raised drawbridge and a court of blue spires.
  box('#b87873', 236, 91, 75, 37);
  for (const [x, y, r] of [[252,83,8],[290,81,7],[271,73,11],[305,95,8],[237,97,7]]) turret(p, x, y, r);
  for (let x = 246; x < 300; x += 6) {
    box('#5d426c', x, 108, 7, 26);
    box('#e39a7a', x, 108, 6, 23);
    box('#ffd793', x, 105, 4, 26);
    box('#905060', x + 1, 113, 4, 8);
  }
  oval('#603664', 271, 117, 9);
  box('#603664', 262, 117, 19, 20);
  for (let x = 264; x < 281; x += 3) box('#c66b68', x, 114, 1, 6);
  for (let x = -3; x < width; x += 6) {
    const y = 136 + Math.round(Math.sin(x / 25) * 6);
    oval('#285064', x, y, 14, 9);
    oval('#37726d', x - 1, y - 3, 11, 6);
    oval('#789952', x, y - 7, 8, 4);
    if (x > 42 && x < 216 || x > 243 && x < 300) continue;
    const h = 10 + random(15);
    oval('#314459', x, y - h, 5, h);
    oval('#26716a', x - 2, y - h - 2, 3, h - 2);
    box('#85964d', x - 3, y - 2 * h + 6, 2, h - 6);
  }
  box('#174264', 0, 142, width, 60);
  box('#287e87', 0, 142, width, 48);
  box('#60b799', 0, 142, width, 16);
  for (let i = 0; i < 160; i++) {
    box(i % 3 ? '#91d69e' : '#327b82', random(width), 142 + random(27), random(12) + 1);
  }
  box(INK, 0, 198, width, 44);
}

function moat(p, x, width, scroll, beat, bridge) {
  const { box, oval } = p;
  for (let u = -24 - (scroll % 24); u < width; u += 24) {
    if (u + 11 > x && u + 11 < x + 95) continue;
    box(INK, u, FLOOR - 7, 24, 35);
    box('#79536b', u + 1, FLOOR - 4, 23, 29);
    box('#d88264', u + 1, FLOOR - 4, 22, 14);
    box('#ffcc83', u, FLOOR - 6, 23, 6);
    box('#c17b61', u + 11, FLOOR - 5, 7, 2);
    box('#ffdd9a', u + 3, FLOOR - 4, 5, 2);
    box('#ac6362', u + 6, FLOOR + 4, 6);
    box('#af6e6c', u + 3, FLOOR + 12, 11, 5);
    box('#855264', u + 3, FLOOR + 19, 11, 2);
  }
  if (bridge) {
    for (let i = -1; i < 14; i++) {
      const u = x + i * 8, v = FLOOR - 9 + Math.cos(beat + i);
      box(INK, u, v, 9, 14);
      box('#a44f42', u + 1, v + 1, 6, 10);
      box(GOLD, u + 1, v + 1, 6, 5);
      box(CREAM, u + 2, v + 2, 3);
      box(INK, u + 3, v + 9, 2, 2);
    }
  }
  for (let i = 0; i < 25; i++) {
    const u = (i * 79 + beat * 2) % width;
    oval(i % 4 ? '#5698ab' : '#ffd29a', u, 191 + i % 7, i % 6 + 1, 1);
  }
}

// Draw a line with a square nib so the rotating blade keeps a pixel edge.
function stroke({ box }, x, y, dx, dy, r, color) {
  const count = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= count; i++) box(color, x + dx * i / count - r, y + dy * i / count - r, r * 2 + 1, r * 2 + 1);
}

function sword(p, x, y, tilt, color) {
  const dx = Math.sin(tilt), dy = -Math.cos(tilt);
  for (const [r, c] of [[5,INK],[3,STEEL],[2,ICE],[1,'#fffddc']]) {
    stroke(p, x + dx * 9, y + dy * 9, dx * 32, dy * 32, r, c);
  }
  for (let j = 0; j < 11; j++) p.oval(INK, x + dx * (45 + j), y + dy * (45 + j), 5 - Math.floor(j / 2));
  for (let j = 0; j < 11; j++) {
    const distance = 39 + j;
    p.oval(ICE, x + dx * distance, y + dy * distance, Math.min(3, 5 - Math.floor(j / 2)));
  }
  stroke(p, x + dx * 28, y + dy * 28, dx * 20, dy * 20, 1, '#fffddc');
  for (const [r, c] of [[3,INK],[2,HONEY],[1,GOLD]]) {
    stroke(p, x + dx * 7 - dy * 11, y + dy * 7 + dx * 11, 22 * dy, -22 * dx, r, c);
  }
  p.oval(INK, x, y, 8);
  p.oval(color, x, y - 1, 6);
  p.box(CREAM, x - 3, y - 5, 6, 2);
}

function shield(p, x, y, color) {
  for (const [r, tint] of [[21,INK],[19,HONEY],[17,GOLD],[15,INK],[13,color]]) {
    p.oval(tint, x, y, r, r + 3);
  }
  p.stamp(['....y....','...yyy...','...ywy...','..yywyy..','yywwwwwyy','..yywyy..','...ywy...','...yyy...','....y....'],
    { w: CREAM, y: INK }, x - 9, y - 9, 2);
  for (const dx of [-10, 10]) for (const dy of [-16, 16]) p.oval(CREAM, x + dx, y + dy, 1);
}

function giant(p, colors, task, step, fall, beat, won) {
  const { box, oval, stamp } = p;
  const rise = Math.sin(step * Math.PI), tumble = clamp(fall * 3) * clamp((1 - fall) * 5);
  const jump = task === PIT, lifting = task === GATE || won;
  const x = 105 + 12 * rise + 32 * tumble + (task & BRIDGE ? 5 * Math.sin(beat) : 0);
  const feet = FLOOR - 3 - (jump ? 29 : 5) * rise;
  const y = feet - 40 + 20 * tumble + (beat % 6 < 3 ? 1 : 0);
  const arm = lifting ? 32 * (won ? 1 : rise) : 0;
  oval('#3627438c', x - 3, FLOOR - 1, 39 - rise * 5, 6);
  // Scalloped cape, steel plates, and a brass-buckled belly.
  for (let i = 0; i < 35; i++) {
    const u = x - i * 1.7, v = y - 19 + i + Math.sin(beat + i * .35) * i / 7;
    box(PLUM, u, v, 4, 18);
    box(SCARLET, u, v + 2, 4, 11);
    box('#ff774e', u, v + 2, 3, 2);
    box(GOLD, u, v + 14, 2, 2);
  }
  for (const side of [-1, 1]) {
    const bit = side === -1 ? LEFT : RIGHT;
    const walk = task & bit ? rise : 0;
    const u = x + side * 16 + walk * 15 - tumble * (side === -1 ? 82 : 63);
    const v = feet - walk * (jump ? 7 : 13) - tumble * (side === -1 ? 42 : 20);
    box(INK, u - 9, v - 36, 19, 24);
    box(STEEL, u - 7, v - 34, 15, 20);
    stamp(boot, { ...metal, p: colors[bit] }, u - 17, v - 22, 2);
  }
  oval(INK, x, y, 29, 23);
  oval(STEEL, x, y - 2, 26, 19);
  oval(ICE, x + 6, y - 4, 18, 15);
  box(INK, x - 22, y + 8, 45, 9);
  box('#904851', x - 20, y + 10, 41, 4);
  box(GOLD, x + 1, y + 7, 11, 11);
  box(INK, x + 4, y + 10, 5, 5);
  const headX = x + 3 + 31 * tumble, headY = y - 30 + 24 * tumble;
  stamp(plume, { '#': PLUM, h: '#ffb35f', a: '#ff5560', d: '#b0225a' },
    headX - 55 - tumble * 26, headY - 36 - tumble * 21 + beat % 3, 2);
  stamp(helm, metal, headX - 28, headY - 22, 2);
  for (const dx of [-6, 10]) {
    if (tumble > .6) {
      stroke(p, headX + dx - 3, headY + 2, 6, 6, 1, PLUM);
      stroke(p, headX + dx - 3, headY + 8, 6, -6, 1, PLUM);
    } else {
      box(INK, headX + dx + (jump ? -2 : 1), headY + 3, 5, 6);
      box(CREAM, headX + dx + 3, headY + 3, 2, 2);
    }
  }
  const split = task & SWORD && !lifting ? rise : 0;
  const block = task & SHIELD && !lifting ? rise : 0;
  sword(p, x + 32 + split * 12 + tumble * 19, y - 3 - arm + split * 12, .34 + split * 1.64 + tumble * 1.5 - arm / 80, colors[SWORD]);
  shield(p, x - 29 + block * 72 - tumble * 13, y - arm - block * 14, colors[SHIELD]);
  if (tumble > .5 || won) {
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 3 + beat / 2;
      const u = headX + Math.cos(a) * 35, v = headY - 36 + Math.sin(a) * 11;
      stamp(['..y..','.yyy.','yywyy','.yyy.','..y..'], { y: GOLD, w: CREAM }, u - 5, v, 2);
    }
  }
}
function obstacle(p, task, progress, step, beat) {
  const { box, oval } = p;
  const rise = Math.sin(step * Math.PI);
  if (task === GATE) {
    for (const x of [167, 260]) {
      box(INK, x, 75, 23, 96);
      for (let i = 0; i < 8; i++) {
        const v = 76 + i * 11;
        box('#876476', x + 1, v, 21, 10);
        box('#eeaa76', x + 1, v, 16, 9);
        box(CREAM, x + 1, v, 12, 2);
      }
    }
    const base = 164 - 88 * clamp(step * 1.9);
    for (let x = 193; x < 257; x += 10) {
      box(INK, x, 73, 7, base - 73);
      box(STEEL, x + 1, 73, 3, base - 74);
      for (let i = 0; i < 4; i++) box(INK, x + i, base + i, 7 - i * 2);
    }
    for (let v = base - 17; v > 76; v -= 26) {
      box(INK, 190, v, 70, 8);
      box(HONEY, 190, v + 1, 70, 5);
      for (let x = 196; x < 257; x += 10) box(CREAM, x, v + 2, 2, 2);
    }
    box(INK, 163, 67, 124, 18);
    box('#9b5960', 165, 69, 120, 13);
    box('#faac70', 165, 69, 120, 5);
    for (let x = 163; x < 285; x += 14) {
      box(INK, x, 57, 12, 11);
      box('#faac70', x + 1, 58, 9, 10);
      box(CREAM, x + 1, 58, 8, 2);
    }
    for (const x of [168, 265]) {
      box(INK, x, 85, 17, 37);
      box(SCARLET, x + 1, 85, 15, 34);
      p.text('↑', x + 8, 101, GOLD, 2);
    }
  } else if (task & SWORD) {
    const t = clamp((step - .35) * 2);
    for (let i = 0; i < 6; i++) {
      const x = 193 + i * 13 + (i < 2 ? -42 : 55) * t;
      const y = 152 - i * 3 - (i < 2 ? 14 : 31) * Math.sin(t * Math.PI);
      oval(INK, x, y, 15, 17);
      oval('#8f4147', x - 1, y, 14, 15);
      oval('#c2693c', x, y - 4, 12, 9);
      box('#ffad63', x - 8, y - 11, 16, 3);
      if (i < 5) continue;
      stroke(p, x - 8, y - 7, -11, -17, 5, INK);
      stroke(p, x - 8, y - 7, -11, -17, 3, '#9c4940');
      for (let k = 0; k < 6; k++) {
        const u = x - 29 + k * 5, v = y - 27 + (k % 3) * 3;
        oval('#265353', u, v, 7);
        oval('#84b345', u, v - 2, 6);
        box('#d4e771', u - 4, v - 5, 6, 2);
      }
    }
    for (const [r, c] of [[16,INK],[14,'#ffb863'],[10,'#b66643'],[8,'#ffce7c'],[3,'#bc6949']]) {
      oval(c, 190 - t * 42, 153 - 14 * Math.sin(t * Math.PI), r - 2, r);
    }
    if (rise > .5) {
      for (let j = 0; j < 12; j++) box(CREAM, 182 + 36 * Math.cos(j) * t, 148 + 44 * Math.sin(j) * t, 4, 4);
    }
  } else if (task & SHIELD) {
    for (let i = 0; i < 3; i++) {
      const x = 253 - 68 * progress - rise * 72 + i % 2 * 24;
      const y = 98 + i * 17 - 30 * clamp((step - .5) * 2);
      box(INK, x, y, 46, 5);
      box(GOLD, x + 2, y + 1, 39, 2);
      for (let j = 0; j < 10; j++) {
        box(INK, x + j, y + 2 - j, 2, 2 * j + 1);
        if (j > 2) box(ICE, x + j, y + 4 - j, 1, 2 * j - 3);
        box(INK, x + 34 + j, y + 2 - j, 10, 2 * j + 1);
        box(SCARLET, x + 34 + j, y + 3 - j, 8, 2 * j - 1);
        box(GOLD, x + 34 + j, y + 3 - j, 6, 1);
      }
    }
  } else if (task !== PIT && !(task & BRIDGE)) {
    for (let i = 0; i < 3; i++) {
      p.text('→', 180 + i * 25 + (beat % 4) - step * 70, FLOOR + 3, INK, 3);
      p.text('→', 180 + i * 25 + (beat % 4) - step * 70, FLOOR + 1, CREAM, 3);
    }
  }
}

function panel(p, state, unit, me, crew, task, pad, now) {
  const { oval, box, text } = p;
  const call = unit.phase === 'call', set = unit.pressed;
  const mine = me?.charge || 0, needed = mine & task;
  const hit = call && needed && !(set & mine);
  const fall = unit.phase === 'fall', home = unit.phase === 'home';
  const binds = pad ? ['A','B'] : ['1','2'];
  const roles = LIMBS.filter(bit => mine & bit);
  const key = binds[roles.indexOf(needed)];
  const move = needed && hit ? key + ' ' + LABELS[needed] : set & mine ? 'READY!' : 'WAIT';
  const prompt = fall ? 'OOF!' : home ? 'HOME!' : !call ? 'ONWARD!' : move;
  const color = fall ? '#ff7b73' : hit ? MINT : CREAM;
  box(INK, 6, 5, 160, 38);
  box('#9a4951', 8, 7, 156, 34);
  box(GOLD, 8, 7, 156, 30);
  box(hit ? '#184353' : '#33264c', 10, 9, 152, 26);
  text(prompt, 86, 22, color, 2);
  const bar = call ? clamp((unit.due - now) / (unit.due - unit.start)) : 0;
  box(bar < .25 ? '#ff6356' : MINT, 8, 37, 156 * bar, 4);
  const units = state.knight.units;
  units.forEach((other, i) => {
    const y = 18 + (i - (units.length - 1) / 2) * 11, tint = other === unit ? GOLD : '#8ab8b2';
    box(INK, 185, y - 4, 137, 9);
    box('#63436b', 186, y - 2, 135, 5);
    box(tint, 186, y - 2, 135 * other.stride / state.team.goal, 5);
    for (let j = 1; j <= state.team.goal; j++) box(INK, 185 + j * 135 / state.team.goal, y - 2, 1, 5);
    if (other === unit) text('→', 178, y, INK, 2);
  });
  for (const [i, bit] of [SHIELD, LEFT, RIGHT, SWORD].entries()) {
    const x = 4 + i * 83;
    const player = crew.find(p => p.charge & bit);
    const local = mine & bit, required = call && task & bit;
    const border = required ? set & bit ? MINT : GOLD : local ? CREAM : '#a895be';
    box(border, x, 201, 78, 35);
    box(required ? '#304d56' : '#36294f', x + 2, 203, 74, 31);
    const tint = player?.color ?? STEEL;
    box(tint, x + 2, 231, 74, 3);
    oval(INK, x + 15, 217, 12);
    oval(tint, x + 15, 216, 10);
    if (local) text(binds[roles.indexOf(bit)], x + 15, 216, INK, 2);
    else if (set & bit) text('+', x + 15, 216, INK, 2);
    else box(INK, x + 11, 215, 9, 2);
    text(LABELS[bit].split(' ')[0], x + 51, 211, border);
    text(local ? 'YOU' : required ? set & bit ? 'READY' : 'NOW!' : 'CREW', x + 51, 224, local ? CREAM : border);
  }
}

function tumblekeep(p, w, h) {
  landscape(p, w, h);
  const restore = p.copy();
  return (state, now, me, pad) => {
    const unit = state.knight.units[me?.lane] ?? state.knight.units[0];
    if (!unit) return;
    restore();
    const crew = Object.values(state.players).filter(q => q.participating && q.connected && state.knight.units[q.lane] === unit);
    const colors = Object.fromEntries(LIMBS.map(bit => [bit, crew.find(q => q.charge & bit)?.color || STEEL]));
    const progress = clamp((now - unit.start) / Math.max(1, unit.due - unit.start));
    const travel = unit.phase === 'stride' ? progress : 0;
    const fall = unit.phase === 'fall' ? progress : 0;
    const beat = sceneryFrame(now, 112), task = state.knight.route[unit.stride];
    for (let i = 0; i < 5; i++) {
      const x = (beat * 2 + 97 + i * 13) % (w + 55) - 12, y = 52 + Math.abs(i - 2) * 5;
      for (const side of [-1, 1]) p.box('#734868', x + side * 3, y - ((i + beat) % 3), 3);
    }
    for (const [x, y] of [[271, 45], [252, 61], [290, 61]]) {
      p.box(INK, x, y - 8, 1, 10);
      for (let i = 0; i < 12; i++) p.box(SCARLET, x + 1 + i, y - 8 + Math.sin(beat + i / 3), 1, 7 - i / 2);
    }
    const bridge = task & BRIDGE;
    const hole = task === PIT ? 154 - travel * 182 : bridge ? 56 : -150;
    moat(p, hole, w, (unit.stride + travel) * 120, beat, bridge);
    if (task) obstacle(p, task, progress, travel, beat);
    giant(p, colors, task, travel, fall, beat, unit.phase === 'home');
    if (fall > .27 && fall < .84) {
      for (let k = 0; k < 14; k++) p.oval('#ffdb94', 130 + (k % 2 ? -1 : 1) * k * 10 * fall, FLOOR - (k % 4) * 3, 5);
    }
    panel(p, state, unit, me, crew, task, pad, now);
  };
}

export function draw(g, state, pad, now, localId, overlay, usingPad) {
  if (!state.knight) return;
  const me = state.players[localId];
  fieldSurface(g.scene, 'tumblekeep', tumblekeep)(state, now, me?.participating ? me : null, usingPad);
}
