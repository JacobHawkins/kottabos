import { PLAYER_COLORS } from '../shared/constants.js';
import { BITES } from '../shared/bites.js';

const pigments = PLAYER_COLORS.map(color => Number.parseInt(color.slice(1), 16));

export function drawTerritory(g, state, pad) {
  const cell = state.cellSize;
  for (let i = 0; i < state.tiles.length; i++) {
    const col = i % state.columns, row = Math.floor(i / state.columns);
    const x = pad + col * cell, y = pad + row * cell;
    const seat = state.tiles[i];
    const color = seat ? pigments[seat - 1] : (row + col) % 2 ? 0x344953 : 0x394e59;
    g.fillStyle(color, seat ? .92 : 1);
    g.fillRoundedRect(x + 2, y + 2, cell - 4, cell - 4, 5);
    if (seat) {
      // A second mark identifies neighboring territories of similar colors.
      const group = Math.floor((seat - 1) / 4);
      g.lineStyle(3, 0x10212c, .45);
      for (let j = 0; j <= (seat - 1) % 4; j++) {
        const left = x + 10 + 8 * j;
        g.lineBetween(left, y + 13, left + group * 2, y + 7 + group);
      }
    } else {
      g.fillStyle(0x829698, .45);
      g.fillCircle(x + cell / 2, y + cell / 2, 2);
    }
  }
}

export function drawMeadow(g, state, pad, time) {
  const width = state.columns * state.cellSize, height = state.rows * state.cellSize;
  g.fillStyle(0x20463e);
  g.fillRoundedRect(pad, pad, width, height, 9);
  for (let row = 0; row < state.rows; row++) {
    for (let col = 0; col < state.columns; col++) {
      const x = pad + col * state.cellSize + 9 + (13 * row + col * 5) % 24;
      const y = pad + row * state.cellSize + 10 + (19 * col + row * 7) % 25;
      g.lineStyle(1.5, 0x5b9a76, .42);
      g.lineBetween(x - 3, y - 4, x, y);
      g.lineBetween(x, y, x + 2, y - 5);
    }
  }
  for (const bite of state.entities) {
    const x = pad + bite.x, y = pad + bite.y, r = BITES[bite.kind].radius;
    g.fillStyle(0x112f32, .65);
    g.fillEllipse(x, y + 6, 2 * r, 8);
    if (bite.kind === 'firefly') {
      const pulse = (Math.sin(time / 110 + bite.y) + 1) / 2;
      g.fillStyle(0xffdd57, .13 + pulse * .15);
      g.fillCircle(x, y, r + 4);
      g.fillStyle(0xe0fbef);
      g.fillEllipse(x - 6, y - 3, 9, 4 + pulse * 4);
      g.fillEllipse(x + 6, y - 3, 9, 4 + pulse * 4);
      g.fillStyle(0xffda56);
      g.fillEllipse(x, y + 1, 9, 15);
    } else if (bite.kind === 'berry') {
      g.fillStyle(0xff83aa);
      g.fillCircle(x - 4, y - 1, 5);
      g.fillCircle(x + 4, y - 1, 5);
      g.fillCircle(x, y + 4, 5);
      g.fillStyle(0xafe7a1);
      g.fillTriangle(x, y - 4, x + 2, y - 11, x + 8, y - 9);
    } else {
      g.fillStyle(0xf2bc77);
      g.fillRoundedRect(x - 6, y - 6, 12, 12, 3);
      g.fillStyle(0x885e45);
      g.fillCircle(x - 2, y + 2, 1.5);
      g.fillCircle(x + 3, y - 2, 1.5);
    }
  }
}
