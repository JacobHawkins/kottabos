import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { CREAM, GOLD, INK } from './landscape.js';

// Rasterize a tilted elliptical ring in two arcs to occlude the far side.
function ring({ box }, front) {
  for (let i = 0; i < 270; i++) {
    const angle = (i / 270 + Number(!front)) * Math.PI;
    const x = Math.cos(angle), y = Math.sin(angle);
    box('#573867', 249 + x * 63, 78 - x * 19 + y * 9, 2, 5);
    box('#dc795e', 249 + x * 63, 78 - x * 19 + y * 9, 2, 4);
    box('#ffc475', 249 + x * 63, 78 - x * 19 + y * 9, 2, 2);
    box('#b76b7a', 249 + x * 68, 78 - x * 20 + y * 13, 2);
  }
}

function sky(p, width, height) {
  const { box, oval } = p, random = scatter(117);
  box('#100f32', 0, 0, width, height);
  for (let i = 0; i < 280; i++) {
    const x = random(width), y = 210 - x / 2 + random(60) - 30;
    oval(['#201d4e', '#2e275f', '#432565', '#472b70'][random(4)], x, y, 6 + random(19), 3 + random(7));
  }
  for (let i = 0; i < 760; i++) {
    box(['#584b92', '#4a518a', '#9465a1', '#7a89bf'][random(4)], random(width), random(height));
  }

  ring(p, false);
  oval('#312056', 249, 78, 36);
  oval('#953d75', 249, 78, 35);
  oval('#da506f', 243, 73, 28, 29);
  oval('#f47e71', 240, 66, 22, 19);
  for (let i = -32; i <= 32; i++) {
    const r = Math.sqrt(34 * 34 - i * i);
    const tilt = 78 - i * .27;
    box('#f09979', 249 + i, tilt - Math.min(18, r - 7), 1, 3);
    if (i > -25 && i < 14) box('#ffc585', 249 + i, tilt - 21, 1, 2);
    if (i > -28 && i < 25) box('#8d3e76', 249 + i, tilt + 16, 1, 2);
    box('#a34c7a', 249 + i, tilt - 7, 1, 5);
  }
  ring(p, true);
  // Cratered satellite and the stepped edge of a nearby ocean planet.
  oval('#3f3970', 168, 49, 12);
  oval('#8c82af', 166, 48, 10);
  oval('#cec7da', 164, 46, 7);
  oval('#8983ad', 161, 44, 3);
  oval('#776592', 168, 51, 2);
  oval('#776592', 168, 43, 1);
  oval('#3052a1', 21, height + 55, 117);
  oval('#57c4d8', 21, height + 55, 112);
  oval('#2485b8', 21, height + 55, 109);
  for (let i = 0; i < 350; i++) {
    const x = random(108), y = height - random(53);
    if ((x - 21) ** 2 + (y - height - 55) ** 2 >= 98 ** 2) continue;
    const cloud = i % 13 === 1;
    box(cloud ? '#b6f0e7' : i % 2 ? '#276cad' : '#48abc4', x, y + Math.floor(x / 15), random(12) + 2, cloud ? 2 : 3);
  }

  const stars = Array.from({ length: 84 }, () => [random(width), random(height), random(5)]);
  const restore = p.copy();
  return { p, paint(beat, flight) {
    restore();
    for (const [sx, y, depth] of stars) {
      const x = flight ? (sx + width - (beat * depth) % width) % width : sx;
      const pulse = (beat + y + sx) % 17;
      box(pulse < 9 ? CREAM : '#988fc6', x, y, flight && depth > 2 ? 4 : 1);
      if (pulse < 4 && depth < 3) {
        box('#78deee', x - 2, y, 5);
        box('#78deee', x, y - 2, 1, 5);
        box(CREAM, x, y);
      }
    }
  } };
}

export function drawLaunchRange(g, state, now, localId, pad) {
  const space = fieldSurface(g.scene, 'space', sky);
  const flight = state.gameStage === 'flight';
  space.paint(sceneryFrame(now, 100), flight);
  const { box } = space.p;
  const spacing = Math.min(48, Math.floor(180 / state.laneCount));
  for (const player of Object.values(state.players)) {
    if (!player.participating) continue;
    const y = (pad + player.lane - 9) / 2, local = player.id === localId;
    const color = player.color;
    box('#100f3260', 14, y - spacing / 2, 312, spacing);
    box(color + (local ? '32' : '0d'), 14, y - spacing / 2, 312, spacing);
    box(color + (local ? 'b0' : '63'), 30, y, 280);
    for (let x = 30; x <= 310; x += 35) {
      box(color, x, y - 2, 1, 5);
      box(CREAM, x, y);
    }
    if (flight && player.distance > 0) {
      const span = Math.max(0, (player.x - 65) / 2);
      box(color + '41', 30, y - 2, span, 5);
      box(color, 30, y, span);
    }
  }
}

const SHIP = [
  '.##.........................',
  '.#cc###.....#####...........',
  '..#ccch#####ggggg###........',
  '..#ccgggggg#.....#ww##......',
  '...#chwwwg#.......#www##....',
  '.##cwhwwg#.........#ggcc##..',
  '#gg#wgwgg#.........#wccccch#',
  '#hw#wgwgg#.........#gcccccch#',
  '#gg#ggwgg#.........#gcccccch#',
  '.##chgggg#.........#ghccch#.',
  '...#chhhhG#.......#ghhh##...',
  '..#cchhhhhh#.....#hh###.....',
  '..#cchh#####ggggg###........',
  '.#cch##.....#####...........',
  '.###........................',
];

export function drawRocket(g, player, state, worldX, worldY, now) {
  const { box, stamp } = fieldSurface(g.scene, 'space', sky).p;
  const x = Math.round(worldX / 2), y = Math.round(worldY / 2);
  const beat = sceneryFrame(now, 75) + Math.floor(player.lane);
  if (state.gameStage === 'flight' && player.charge > 0 && state.phase === 'playing') {
    for (let dy = -3; dy <= 3; dy++) {
      const length = 12 - Math.abs(dy) * 3 + (beat + dy + 3) % 3;
      box('#f85c41', x - 13 - length, y + dy, length);
      if (length >= 5) box(GOLD, x - 10 - length, y + dy, length - 3);
      if (length >= 7) box(CREAM, x - 14 - length / 3, y + dy, 1 + length / 3);
    }
    for (let i = 0; i < 6; i++) {
      box(i % 2 ? GOLD : player.color, x - 16 - (beat + i * 7) % 16, y - 5 + (i * 9 + beat) % 11, 2);
    }
  }
  if (state.gameStage === 'fueling' && now - player.actionAtMs < 200) {
    box(GOLD, x - 17, y - 2, 4, 5);
    box(CREAM, x - 20, y, 7);
  }
  stamp(SHIP, { '#': INK, c: player.color, h: '#90516b', g: GOLD, G: '#cc7255', w: CREAM, '.': undefined },
    x - 14, y - 7);
  box('#142340', x - 4, y - 3, 9, 6);
  box('#142340', x - 3, y - 4, 7, 8);
}
