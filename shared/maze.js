// Two branching bridge networks meet at the lantern in the centre. Dots are open air.
export const MAZE_LAYOUT = Object.freeze([
  '........................',
  '........................',
  '........#####...........',
  '........#...#...........',
  '.....######.#....####...',
  '.....#......#..###..###.',
  '.....#......###..#..#...',
  '.###.#........#..#..#...',
  '.#S###........####..##F.',
  '.###.#........#..#..#...',
  '.....#..##..###..#..##..',
  '.....#..#.###....##..#..',
  '.....####.#.......#..#..',
  '........#.#.....######..',
  '........###.............',
  '........................',
  '........................',
]);

export const MAZE_SIZE = 32;
export const MAZE_MS = 45_000;
export const FALL_MS = 1000;
export const RETURN_MS = 350;
export const MAZE_COLUMNS = MAZE_LAYOUT[0].length;
export const MAZE_ROWS = MAZE_LAYOUT.length;
const cells = MAZE_LAYOUT.join('');
export const MAZE_START = cells.indexOf('S');
export const MAZE_FINISH = cells.indexOf('F');

export function bridgeAt(column, row) {
  if (column < 0 || row < 0 || column >= MAZE_COLUMNS || row >= MAZE_ROWS || MAZE_LAYOUT[row][column] === '.') return -1;
  return row * MAZE_COLUMNS + column;
}

export function bridgeCenter(index) {
  return { x: (index % MAZE_COLUMNS + .5) * MAZE_SIZE, y: (Math.floor(index / MAZE_COLUMNS) + .5) * MAZE_SIZE };
}

// Shortest walking distance accounts for forks and dead ends on the winding bridges.
const remaining = new Map([[MAZE_FINISH, 0]]);
const queue = [MAZE_FINISH];
for (let i = 0; i < queue.length; i++) {
  const tile = queue[i], column = tile % MAZE_COLUMNS, row = Math.floor(tile / MAZE_COLUMNS);
  for (const next of [bridgeAt(column + 1, row), bridgeAt(column - 1, row), bridgeAt(column, row + 1), bridgeAt(column, row - 1)]) {
    if (next < 0 || remaining.has(next)) continue;
    remaining.set(next, remaining.get(tile) + 1);
    queue.push(next);
  }
}

export function mazeProgress(tile) {
  if (!remaining.has(tile)) return 0;
  return Math.max(0, Math.floor(100 * (1 - remaining.get(tile) / remaining.get(MAZE_START))));
}
