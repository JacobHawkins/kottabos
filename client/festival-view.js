import { PLAYER_COLORS } from '../shared/constants.js';
import { fieldSurface, scatter } from './field-surface.js';
import { CREAM, GOLD } from './landscape.js';
import { crown, heart, medallion, prize } from './festival-prizes.js';
import { festivalVillage, glint } from './festival-village.js';

const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const clamp = n => Math.max(0, Math.min(1, n));
const ease = n => n * n * (3 - 2 * n);
const streamers = ['#ff4979', '#ffda3b', '#74f6ff', '#6bffa4', '#fb9fff', '#fffbc2'];
const shells = [
  ['#eb2988', '#ff6e85', '#ffde90'], ['#3d79ff', '#3ce6f6', '#d3ffdf'],
  ['#ed5031', '#ffa938', '#fff8a5'], ['#9c4eff', '#ff83ef', '#fff2dd'],
];

// A brief rocket trail, then curling embers. Each one follows the same
// trajectory at an arbitrary seek time, including its short fading tail.
function firework(p, x, y, radius, age, colors, isHeart) {
  const { box, oval } = p;
  if (age < 0) {
    if (age < -400) return;
    for (let i = 0; i < 19; i++) {
      const t = (i * 10 - age) / 400;
      box(colors[2 - Math.floor(i / 7)], x + t * 13 + Math.sin(i) * t, y + t * 66, 1, i % 2 + 1);
    }
    return;
  }
  const u = age / 1540;
  if (u >= 1) return;
  const count = isHeart ? 40 : 28;
  if (u < .65) {
    const core = Math.round(radius * (.66 - u));
    for (const r of [core, core + 5, core + 11]) oval(colors[0] + '12', x, y, r);
    glint(p, x, y, colors[2], Math.ceil(core / 4));
  }
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count, fade = u + (i * 17 % 9) * .021;
    if (fade > 1) continue;
    const speed = i % 2 ? .77 : 1;
    const dx = isHeart ? Math.sin(a) ** 3 : Math.cos(a) * speed;
    const dy = isHeart
      ? (-13 * Math.cos(a) + 5 * Math.cos(2 * a) + 2 * Math.cos(3 * a) + Math.cos(4 * a)) / 16
      : Math.sin(a) * speed;
    for (let d = isHeart ? 4 : 9; d >= 0; d--) {
      const t = u - d * .024;
      if (t < .02 || d > (1 - fade) * 21) continue;
      const r = radius * (1 - (1 - t) ** 2.6);
      const v = y + r * dy + 21 * t * t, h = x + r * dx;
      const color = colors[fade > .85 || d > 5 ? 0 : d || fade > .72 ? 1 : 2];
      if (!d && i % 4 === 0 && fade < .8) glint(p, h, v, color, 1);
      else box(color, h, v, d || fade > .76 ? 1 : 2);
    }
    if (!isHeart && i % 2 === 0 && u > .24 && u < .83) {
      const inner = radius * (u - .23) * .85;
      glint(p, x + Math.cos(a + .1) * inner, y + Math.sin(a + .1) * inner + u * 4, colors[1], u < .55 ? 1 : 0);
    }
  }
}

function fireworks(p, time, team, winner) {
  for (let i = 0; i < 4; i++) {
    const clock = time + [856, 598, 1810, 1552][i];
    const volley = Math.floor(clock / 1920);
    const x = [114, 269, 78, 296][i] + (volley % 3 - 1) * 6;
    const y = [34, 36, 26, 40][i];
    const love = team && (i < 2 || volley % 2 === 0);
    firework(p, x, y, (i < 2 ? 31 : 21) + (winner ? 5 : 0), clock % 1920 - 400,
      shells[love ? (i % 2) * 3 : (volley + i) % 4], love);
  }
  for (let i = 0; i < 18; i++) {
    const t = (time + i * 541) % 2300;
    if (t < 650) glint(p, 12 + i * 83 % 362, 5 + i * 37 % 77, '#afe8ff', Math.round(2 * Math.sin(t / 207)));
  }
  // Paper lanterns rise from the far shore in the gaps between volleys.
  for (let i = 0; i < 9; i++) {
    const t = (time + i * 2890) % 5900 / 5900;
    const x = 114 + i * 19 + 6 * Math.sin(i + t * 7), y = 103 - t * 117;
    const r = i % 3 ? 1 : 2;
    p.oval('#ff7f2526', x, y, r * 4);
    p.oval('#ff6242', x, y, r, r + 1);
    p.box('#ffcd55', x - r + 1, y - r, 2 * r - 1, 2 * r + 1);
    p.box(CREAM, x, y, 1, r + 1);
  }
}

function confetti(p, time, elapsed, winner) {
  const random = scatter(864);
  for (let i = 0; i < (winner ? 110 : 56); i++) {
    const phase = time / (80 + random(180)) + i;
    const x = random(384) + Math.sin(phase * .6) * 7;
    const y = (random(176) + time / (15 + random(17))) % 176 + 3;
    const color = streamers[random(6)];
    if (y <= 55) continue;
    const w = 1 + Math.abs(2 * Math.sin(phase));
    p.box(color, x, y, w, 1 + Math.abs(2 * Math.cos(phase)));
    if (i % 3 === 0) p.box(CREAM, x + w - 1, y);
  }
  // Paired confetti cannons timed to the crown landing.
  const t = (elapsed - 1080) / 1650;
  if (t < 0 || t > 1) return;
  for (let i = 0; i < 76; i++) {
    const x = (12 + t * (40 + random(200))) + Math.sin(i + 14 * t) * 5;
    const y = 151 - t * (280 + random(240)) + 510 * t * t;
    if (y < 168) p.box(streamers[i % 6], i % 2 ? x : 384 - x, y, 2 + Math.sin(i + t * 21), 2);
  }
}

// Keep the entire award group on a single level. Reserve a matching wing
// on either side, even when one has an extra friend. A cheer spans 18 pixels.
function formation(rows, awards, step, coop) {
  const award = awards[step - 1];
  const featured = row => award ? award.recipientIds.includes(row.id) : coop || row.place === 1;
  const leads = step ? rows.filter(featured) : rows;
  const friends = step ? rows.filter(row => !featured(row)) : [];
  const wing = Math.ceil(friends.length / 2);
  const n = leads.length;
  // A long Endless session can include former seats as well as today's crew.
  const wingPitch = Math.min(20, 344 / Math.max(n + 2 * wing, 1));
  const pitch = Math.min(step ? 72 : 92, (344 - 2 * wingPitch * wing) / Math.max(n, 1));
  const size = pitch >= 56 ? 3 : pitch >= 38 ? 2 : pitch >= 27 ? 1.5 : 1;
  const width = Math.round(n * pitch);
  const gap = Math.min(84, (344 - width) / (2 * Math.max(1, wing)));
  const actors = friends.map((row, i) => {
    const left = i < wing;
    const slot = left ? wing - 1 - i : i - wing;
    const inset = !left && friends.length % 2 ? gap * .25 : 0;
    const offset = width / 2 + (slot + .5) * gap + inset + (gap > 50 ? 11 : 0);
    return { row, size: gap >= 39 ? 2 : gap >= 29 ? 1.5 : 1, x: 192 + (left ? -offset : offset), y: 168 };
  });
  leads.forEach((row, i) => actors.push({
    row, x: 192 + (i - (n - 1) / 2) * pitch, y: step ? 154 : 165, size, lead: !!step,
  }));
  return { actors, width: step ? width : 0, award };
}

function podium(p, width, team, time) {
  const { box, oval } = p;
  const r = Math.round(width / 2) + 3;
  if (r < 5) return;
  const fabric = team ? '#14767a' : '#722149';
  // A warm shaft of light and the spreading pool just above the boards.
  for (let y = 53; y < 155; y++) {
    const w = Math.round((r + 9) * (y - 32) / 122);
    box(team ? '#75ffe820' : '#ffca5826', 192 - w, y, 2 * w);
    box('#fff8ac1c', 192 - w * .7, y, 1.4 * w);
  }
  oval('#491234a8', 192, 166, r + 6, 5);
  box('#491937', 191 - r, 153, 2 * r + 3, 15);
  box('#df632e', 192 - r, 154, 2 * r + 1, 13);
  box(fabric, 194 - r, 155, 2 * r - 3, 10);
  box(GOLD, 192 - r, 165, 2 * r + 1, 2);
  box(CREAM, 194 - r, 165, 2 * r - 3);
  oval('#ffae3a', 192, 153, r, 5);
  oval('#ffe770', 192, 152, r, 4);
  oval('#fff6ab', 192, 151, r - 2, 3);
  for (let x = 0; x < r - 4; x += 12) {
    for (const s of x ? [-1, 1] : [1]) {
      const u = 192 + x * s;
      glint(p, u, 161, x % 24 ? GOLD : CREAM, x % 24 ? 1 : 2);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const t = (time + i * 149) % 1080 / 1080;
      const x = 192 + s * (r + 6 + Math.sin(i * 9 + t * 5) * 5);
      if (i % 3) box(CREAM, x, 154 - t * 70, 2, 2);
      else glint(p, x, 154 - t * 70, GOLD, 2);
    }
  }
}

const CAT = [
  '...k.......k...', '..kok.....kok..', '..kookkkkkoak..', '..koyooowwwok..',
  '.kwwowwwowwwwk.', '.kwkkwwwkkwwwk.', '.kpwwkrkwwwppk.', '..kwwwwwwwwwk..',
  '...krrrrrrrk...', '..kokrryrrkok..', '..kwwkhyhkwwk..', '...kkwwwwwkk...',
];

// The village drummer takes the open wing for a duet.
function drummer(p, x, time) {
  const { oval, box } = p;
  const beat = Math.sin(time / 112);
  oval('#50163499', x, 167, 21, 4);
  box('#491435', x - 16, 154, 33, 12);
  box('#ca3243', x - 15, 155, 31, 10);
  for (let i = -12; i <= 12; i += 6) box(GOLD, x + i, 156, 2, 9);
  oval('#672238', x, 154, 17, 4);
  oval(CREAM, x, 153, 16, 3);
  const y = Math.round(131 - Math.max(0, beat) * 3);
  p.stamp(CAT, { k: '#301734', o: '#ff9747', w: '#fff4cb', y: GOLD, h: CREAM, a: '#ff9479',
    p: '#ff9686', r: '#db2549' }, x - 15, y, 2);
  for (const s of [-1, 1]) {
    const v = y + 17 - Math.round(4 * beat * s);
    for (let i = 0; i <= 6; i++) box('#6c3436', x + s * (10 + i), y + 19 + (v - y - 19) * i / 6, 2, 2);
    oval('#71363d', x + 16 * s, v, 3);
    oval(GOLD, x + 16 * s, v - 1, 2);
  }
  if (beat > .5) glint(p, x - 18, y + 6, GOLD);
}

function actor(p, ctx, heroes, target, previous, cue) {
  const { row, lead, size } = target;
  const { elapsed, time, step, team, winner } = cue;
  const seat = Math.max(0, PLAYER_COLORS.indexOf(row.color));
  const phase = time + seat * 327;
  const side = target.x < 192 ? 1 : -1;
  const start = previous?.x ?? target.x - side * 206;
  const travel = step ? clamp(elapsed / 640) : clamp(elapsed / 1330);
  const progress = step ? ease(travel) : 1 - (1 - travel) ** 2;
  const x = Math.round(start + (target.x - start) * progress);
  const floor = Math.round(target.y + ((previous?.y ?? 162) - target.y) * (1 - progress));
  const scale = previous ? previous.size + (size - previous.size) * progress : size;
  let pose, rise = 0;
  if (travel < 1) {
    if (lead) {
      rise = Math.round(27 * Math.sin(travel * Math.PI));
      pose = travel < .1 ? 47 : travel < .5 ? 32 : 33;
    } else {
      pose = (start < target.x ? 24 : 28) + [2, 0, 3, 0][Math.floor(time / 80) % 4];
      if (!step && travel > .1 && travel < .86) p.oval('#ffcd8ba8', x - side * 10 * scale, floor, 4, 2);
    }
  } else if (lead) {
    const jump = (elapsed - 1260) % 1660;
    if (elapsed < 1080) pose = 0;
    else if (jump < 0) pose = 47;
    else {
      pose = 44 + Math.floor(phase / 210) % 2;
      if (jump < 440) rise = Math.round(Math.sin(jump / 440 * Math.PI) * 9);
    }
  } else {
    // Turn to watch the prize, crouch and spring up in a staggered wave.
    const beat = reduced?.matches ? 1470 : phase % 2630;
    if (beat < 490 && step) pose = side > 0 ? 8 : 12;
    else if (beat < 640) pose = 47;
    else if (beat < 1100) {
      rise = Math.round(Math.sin((beat - 640) / 460 * Math.PI) * 11);
      pose = beat < 810 ? 32 : 45;
    } else if (beat > 2150) pose = beat > 2510 ? 1 : 48;
    else pose = 44 + Math.floor(phase / 210) % 2;
    if (step && beat > 1130 && beat < 1900 && seat % 2 === 0) {
      heart(p, x + Math.sin(beat / 170) * 4, floor - size * 22 - (beat - 950) / 38);
    }
  }
  const y = floor - rise;
  p.oval(lead ? '#994526' : '#5c1637a0', x, floor, Math.round(8 * scale - rise * .17), 2);
  const pixels = Math.round(scale * 24);
  ctx.drawImage(heroes, seat * 24, pose * 24, 24, 24,
    x - Math.round(12 * scale), y - Math.round(22 * scale), pixels, pixels);

  if (!lead || elapsed < 640) return;
  const drop = clamp((elapsed - 640) / 560);
  const bounce = 5 * Math.sin(Math.PI * clamp((elapsed - 1200) / 190));
  const top = y - 19 * size + (pose === 47 ? 4 * size : 0);
  if (winner && team) {
    heart(p, x, top - 11 - Math.sin(phase / 210) * 2, size >= 2 ? 2 : 1);
  } else if (winner) {
    const bottom = top - (top - 54) * (1 - drop * drop) - bounce;
    crown(p, x, bottom, size > 1.5 ? 2 : 1);
    if (drop < 1 || phase % 1800 < 450) glint(p, x - 5 * size, bottom - 5 * size, CREAM);
  } else {
    // Pin the little ribbon below the face once the recipient straightens up.
    if (elapsed >= 1260) medallion(p, x, y - 6 * size, size > 2 ? 2 : 1);
    else glint(p, x, top - 11, GOLD, 3);
  }
}

function festival(p, ctx, heroes) {
  const village = festivalVillage(p, ctx);
  let previous, current, lastCast, lastFrame;
  return (state, elapsedMs) => {
    const { standings, ceremonyStep: step, awards } = state;
    const coop = state.gamePool === 'coop';
    const winner = step > awards.length, team = coop && winner;
    const elapsed = reduced?.matches ? 2320 : 40 * Math.floor(Math.max(0, elapsedMs) / 40);
    const time = reduced?.matches ? 2050 : elapsed + (step ? 2600 + 4000 * (step - 1) : 0);
    // No animation state accumulates between steps. Rejoining in the middle
    // of a jump, or skipping to the last award, gives the same composition.
    const cast = JSON.stringify([step, coop, standings.map(row => [row.id, row.color, row.place]),
      awards[step - 2]?.recipientIds, awards[step - 1]?.recipientIds, awards[step - 1]?.icon]);
    if (cast !== lastCast) {
      lastCast = cast;
      const rows = [...standings].sort((a, b) => PLAYER_COLORS.indexOf(a.color) - PLAYER_COLORS.indexOf(b.color));
      previous = step ? formation(rows, awards, step - 1, coop) : null;
      current = formation(rows, awards, step, coop);
    } else if (elapsed === lastFrame) return;
    lastFrame = elapsed;
    village.sky();
    fireworks(p, time, team, winner);
    village.square(time);
    const cheer = elapsed > 1160 && elapsed < 2150;
    village.crowd(time, cheer, false);
    const open = ease(clamp(elapsed / 610));
    if (current.width) podium(p, current.width * open, team, time);
    if (step || elapsed > 1450) confetti(p, time, elapsed, winner);
    prize(p, step, current.award, team, time, step ? open : clamp((elapsed - 580) / 930));
    if (step && current.actors.length === 2 && current.actors[0].lead !== current.actors[1].lead) {
      drummer(p, 282, time);
    }
    const cue = { elapsed, time, step, winner, team };
    for (const target of current.actors) {
      const start = previous?.actors.find(other => other.row === target.row);
      actor(p, ctx, heroes, target, start, cue);
    }
    village.crowd(time, cheer, true);
  };
}

export function drawFestival(scene, state, elapsedMs) {
  const draw = fieldSurface(scene, 'festival', p => {
    const ctx = scene.fieldUnderlay.texture.context;
    ctx.imageSmoothingEnabled = false;
    return festival(p, ctx, scene.textures.get('heroes').getSourceImage());
  });
  draw(state, elapsedMs);
}
