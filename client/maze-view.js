import {
  MAZE_LAYOUT, MAZE_SIZE, MAZE_COLUMNS, MAZE_ROWS, MAZE_START, MAZE_FINISH,
  FALL_MS, bridgeAt, bridgeCenter,
} from '../shared/maze.js';
import { fieldSurface, illustration } from './field-surface.js';

const lagoon = illustration(new URL('./assets/art/lagoon.webp', import.meta.url));
const planks = illustration(new URL('./assets/art/planks.webp', import.meta.url));
const lamps = [[5, 8], [8, 2], [8, 14], [12, 4], [14, 8], [17, 8], [20, 4], [21, 13]];

function drawBridge(ctx, column, row, pad, wood) {
  const size = MAZE_SIZE, x = pad + column * size, y = pad + row * size;
  const north = bridgeAt(column, row - 1) >= 0, south = bridgeAt(column, row + 1) >= 0;
  const west = bridgeAt(column - 1, row) >= 0, east = bridgeAt(column + 1, row) >= 0;
  if (!south) {
    ctx.fillStyle = '#051131ad';
    ctx.fillRect(x, y + size, size, 11);
    ctx.fillStyle = '#502f39';
    ctx.fillRect(x, y + size, size, 5);
    ctx.fillStyle = '#86544b';
    ctx.fillRect(x, y + size, size, 2);
  }

  ctx.save();
  ctx.translate(x, y);
  // Keep planks perpendicular to the route. The illuminated edges mark
  // the exact boundary used by bridgeAt, including around forks.
  if ((west || east) && !(north && south)) {
    ctx.translate(size, 0);
    ctx.rotate(Math.PI / 2);
  }
  if (wood) {
    const half = wood.height / 2;
    ctx.drawImage(wood, 0, (row + column) % 2 * half, wood.width, half, 0, 0, size, size);
  } else {
    ctx.fillStyle = '#b47a54';
    ctx.fillRect(0, 0, size, size);
  }
  ctx.restore();
  ctx.fillStyle = '#ffda8ccc';
  if (!north) ctx.fillRect(x, y, size, 2);
  if (!south) ctx.fillRect(x, y + size - 2, size, 2);
  if (!west) ctx.fillRect(x, y, 2, size);
  if (!east) ctx.fillRect(x + size - 2, y, 2, size);
}

function lantern(ctx, x, y) {
  const glow = ctx.createRadialGradient(x, y - 6, 1, x, y - 6, 65);
  glow.addColorStop(0, '#fff193ee');
  glow.addColorStop(.28, '#ff9d3199');
  glow.addColorStop(.72, '#ff762315');
  glow.addColorStop(1, '#ff762300');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 65, y - 71, 130, 130);
  ctx.fillStyle = '#261934';
  ctx.fillRect(x - 3, y - 12, 6, 17);
  ctx.fillRect(x - 6, y - 18, 12, 14);
  ctx.fillRect(x - 3, y - 21, 6, 4);
  ctx.fillRect(x - 8, y - 19, 16, 3);
  ctx.fillStyle = '#c58243';
  ctx.fillRect(x - 5, y - 20, 10, 1);
  ctx.fillRect(x - 7, y - 18, 14, 1);
  ctx.fillRect(x - 5, y - 6, 10, 1);
  ctx.fillStyle = '#ff921f';
  ctx.fillRect(x - 4, y - 16, 8, 10);
  ctx.fillStyle = '#fff5bc';
  ctx.fillRect(x - 2, y - 15, 4, 8);
  ctx.fillRect(x - 1, y - 24, 2, 3);
}

export function drawMaze(g, state, pad) {
  const art = lagoon(), wood = planks();
  fieldSurface(g.scene, 'bridges-' + !!art + !!wood, (ctx, width, height) => {
    ctx.fillStyle = '#081838';
    ctx.fillRect(0, 0, width, height);
    if (art) ctx.drawImage(art, 0, 0, width, height);
    for (let row = 0; row < MAZE_ROWS; row++) {
      for (let column = 0; column < MAZE_COLUMNS; column++) {
        if (MAZE_LAYOUT[row][column] !== '.') drawBridge(ctx, column, row, pad, wood);
      }
    }
    for (const [column, row] of lamps) {
      lantern(ctx, pad + column * MAZE_SIZE + 3, pad + row * MAZE_SIZE + 3);
    }
  });

  const start = bridgeCenter(MAZE_START), finish = bridgeCenter(MAZE_FINISH);
  const sx = pad + start.x, sy = pad + start.y, fx = pad + finish.x, fy = pad + finish.y;
  for (const d of [-5, 3]) {
    g.lineStyle(3, 0xe7ffe2).lineBetween(sx + d, sy - 6, sx + d + 6, sy).lineBetween(sx + d + 6, sy, sx + d, sy + 6);
  }
  // The finish line sits on the near edge of the entire goal tile.
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 2; x++) {
      g.fillStyle((x + y) % 2 ? 0x241932 : 0xfff6d6).fillRect(fx - 16 + x * 4, fy - 16 + y * 4, 4, 4);
    }
  }
  g.lineStyle(5, 0x442338).lineBetween(fx + 6, fy + 6, fx + 6, fy - 38);
  g.lineStyle(2, 0xf6d682).lineBetween(fx + 6, fy + 6, fx + 6, fy - 38);
  g.fillStyle(0xffd364).fillTriangle(fx + 6, fy - 36, fx + 40, fy - 26, fx + 6, fy - 16);
  g.fillStyle(0xac232d).fillTriangle(fx + 8, fy - 33, fx + 33, fy - 26, fx + 8, fy - 19);
  g.fillStyle(0xfff7a4).fillCircle(fx + 6, fy - 40, 4);
  for (const [column, row] of lamps) {
    const flicker = Math.sin(column + state.roundElapsedMs / 130);
    g.fillStyle(0xffdf63, .15 + flicker * .08);
    g.fillCircle(pad + column * MAZE_SIZE + 3, pad + row * MAZE_SIZE - 8, 12 + flicker);
  }
  for (const p of Object.values(state.players)) {
    if (!p.participating || p.stunnedUntilMs <= state.roundElapsedMs) continue;
    const fraction = Math.min(1, (p.stunnedUntilMs - state.roundElapsedMs) / FALL_MS);
    const x = pad + p.x, y = pad + p.y;
    g.lineStyle(2, 0xffd179, .8).strokeCircle(x, y, 7 + 13 * fraction);
    g.lineStyle(3, 0xffde8f).lineBetween(x - 10, y + 10, x - 10 + 20 * fraction, y + 10);
  }
}
