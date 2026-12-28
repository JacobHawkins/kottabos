import { ARENA } from './constants.js';

export const TILE_LOCK_MS = 800;
export const PAINT_SPEED = 220;

export function inFieldGame(state) {
  return ['maze', 'territory', 'bites', 'fuse', 'ferry', 'heist', 'stack', 'echo',
    'dive', 'patch', 'safari', 'ghosts', 'switches', 'bakery', 'meteors',
    'moving', 'critters', 'pantry', 'railway', 'knight', 'gap', 'flock', 'sender'].includes(state?.gameId) &&
    ['intro', 'countdown', 'playing', 'results'].includes(state.phase);
}

export function arenaFor(state) {
  const columns = state?.columns || ARENA.columns;
  const rows = state?.rows || ARENA.rows;
  const tileSize = state?.cellSize || ARENA.tileSize;
  return { columns, rows, tileSize, width: columns * tileSize, height: rows * tileSize };
}
