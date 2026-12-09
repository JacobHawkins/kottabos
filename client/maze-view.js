import {
  MAZE_LAYOUT, MAZE_SIZE, MAZE_COLUMNS, MAZE_ROWS, MAZE_START, MAZE_FINISH,
  FALL_MS, bridgeAt, bridgeCenter,
} from '../shared/maze.js';

function drawBridge(g, column, row, pad) {
  const size = MAZE_SIZE, x = pad + column * size, y = pad + row * size;
  const north = bridgeAt(column, row - 1) >= 0, south = bridgeAt(column, row + 1) >= 0;
  const west = bridgeAt(column - 1, row) >= 0, east = bridgeAt(column + 1, row) >= 0;
  // Board direction follows each span. The continuous light lip marks its walkable edge.
  g.fillStyle((column + row) % 2 ? 0x9e7452 : 0xa77c58).fillRect(x, y, size, size);
  g.lineStyle(1, 0x58463d, .68);
  for (let i = 0; i < size; i += 8) {
    if ((west || east) && !(north && south)) g.lineBetween(x + i, y + 1, x + i, y + size - 1);
    else g.lineBetween(x + 1, y + i, x + size - 1, y + i);
  }
  g.lineStyle(2, 0xf4cf8d, .95);
  if (!north) g.lineBetween(x, y + 1, x + size, y + 1);
  if (!south) g.lineBetween(x, y + size - 1, x + size, y + size - 1);
  if (!west) g.lineBetween(x + 1, y, x + 1, y + size);
  if (!east) g.lineBetween(x + size - 1, y, x + size - 1, y + size);
}

function lantern(g, x, y) {
  g.fillStyle(0xffb546, .12).fillCircle(x, y - 6, 13);
  g.fillStyle(0x372e34).fillRect(x - 2, y - 10, 4, 14);
  g.fillStyle(0xffce75).fillRoundedRect(x - 3, y - 10, 6, 7, 2);
  g.fillStyle(0xfff0b4).fillRect(x - 1, y - 9, 2, 5);
}

export function drawMaze(g, state, pad) {
  const width = MAZE_COLUMNS * MAZE_SIZE, height = MAZE_ROWS * MAZE_SIZE;
  g.fillStyle(0x122733).fillRoundedRect(pad, pad, width, height, 14);
  for (let n = 0; n < 75; n++) {
    const x = pad + 6 + (n * 1711 % (width - 12)), y = pad + 6 + (n * 2239 % (height - 12));
    g.lineStyle(1, 0x7bb7b4, .24).lineBetween(x - 3, y, x + 3, y);
  }
  for (let row = 0; row < MAZE_ROWS; row++) {
    for (let column = 0; column < MAZE_COLUMNS; column++) {
      if (MAZE_LAYOUT[row][column] === '.') continue;
      if (bridgeAt(column, row + 1) < 0) {
        g.fillStyle(0x4c403b).fillRect(pad + column * MAZE_SIZE, pad + (row + 1) * MAZE_SIZE, MAZE_SIZE, 5);
      }
      drawBridge(g, column, row, pad);
    }
  }
  const start = bridgeCenter(MAZE_START), finish = bridgeCenter(MAZE_FINISH);
  const sx = pad + start.x, sy = pad + start.y, fx = pad + finish.x, fy = pad + finish.y;
  for (const d of [-5, 3]) {
    g.lineStyle(3, 0xe7ffe2).lineBetween(sx + d, sy - 6, sx + d + 6, sy).lineBetween(sx + d + 6, sy, sx + d, sy + 6);
  }
  // The finish line sits on the near edge of the entire goal tile.
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 2; x++) {
      g.fillStyle((x + y) % 2 ? 0x293841 : 0xfff6d6).fillRect(fx - 16 + x * 4, fy - 16 + y * 4, 4, 4);
    }
  }
  g.lineStyle(3, 0xf6d682).lineBetween(fx + 6, fy + 6, fx + 6, fy - 28);
  g.fillStyle(0xe8b84b).fillTriangle(fx + 6, fy - 28, fx + 27, fy - 23, fx + 6, fy - 15);
  for (const [column, row] of [[5, 8], [8, 2], [8, 14], [14, 8], [17, 8], [20, 4], [21, 13]]) {
    lantern(g, pad + column * MAZE_SIZE + 4, pad + row * MAZE_SIZE + 4);
  }
  for (const p of Object.values(state.players)) {
    if (!p.participating || p.stunnedUntilMs <= state.roundElapsedMs) continue;
    const fraction = Math.min(1, (p.stunnedUntilMs - state.roundElapsedMs) / FALL_MS);
    const x = pad + p.x, y = pad + p.y;
    g.lineStyle(2, 0xffd179, .8).strokeCircle(x, y, 7 + 13 * fraction);
    g.lineStyle(3, 0xffde8f).lineBetween(x - 10, y + 10, x - 10 + 20 * fraction, y + 10);
  }
}
