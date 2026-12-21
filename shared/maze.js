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

export function bridgeAt(column, row, course = MAZE_COURSES[0]) {
  if (column < 0 || row < 0 || column >= MAZE_COLUMNS || row >= MAZE_ROWS || course.layout[row][column] === '.') return -1;
  return row * MAZE_COLUMNS + column;
}

export function bridgeCenter(index) {
  return { x: (index % MAZE_COLUMNS + .5) * MAZE_SIZE, y: (Math.floor(index / MAZE_COLUMNS) + .5) * MAZE_SIZE };
}

// Work backwards from each flag once. Every fork, detour and dead end uses
// that course's shortest walking distance, normalized against its own start.
function course(name, layout) {
  const cells = layout.join('');
  const start = cells.indexOf('S'), finish = cells.indexOf('F');
  const remaining = new Map([[finish, 0]]);
  const route = { name, layout: Object.freeze(layout), start, finish, remaining };
  const queue = [finish];
  for (let i = 0; i < queue.length; i++) {
    const tile = queue[i], x = tile % MAZE_COLUMNS, y = Math.floor(tile / MAZE_COLUMNS);
    for (const next of [bridgeAt(x + 1, y, route), bridgeAt(x - 1, y, route),
      bridgeAt(x, y + 1, route), bridgeAt(x, y - 1, route)]) {
      if (next < 0 || remaining.has(next)) continue;
      remaining.set(next, remaining.get(tile) + 1);
      queue.push(next);
    }
  }
  return Object.freeze(route);
}

export const MAZE_COURSES = Object.freeze([
  course('Lantern Bridges', MAZE_LAYOUT),
  course('Mirror Lake', [
    '........................',
    '........................',
    '.....######........####.',
    '.....#..#.#........#..#.',
    '.....#..#.#.....####..#.',
    '.....#..#.#.....#.....#.',
    '.....#..#.#####.#.....#.',
    '.###.#..###...#.#.....#.',
    '.#S###........###.....F.',
    '.###.#..###...#.#.....#.',
    '.....#..#.#####.#.....#.',
    '.....#..#.#.....#.....#.',
    '.....#..#.#.....####..#.',
    '.....#..#.#........#..#.',
    '.....######........####.',
    '........................',
    '........................',
  ]),
  course('Switchback Bay', [
    '........................',
    '........................',
    '.......#####...####.....',
    '...........#...#..#.....',
    '.......#####...#..#####.',
    '.......#...#...#..#...#.',
    '.....###...###.#..#...#.',
    '.###.#.......#.#..#...#.',
    '.#S###.......###..#.##F.',
    '.###.#.......#.#..#.#...',
    '.....#.......#.#..#.#...',
    '.....#.......#.#..###...',
    '.....###..####.#....#...',
    '.......#..#....#....#...',
    '.......####....######...',
    '........................',
    '........................',
  ]),
  course('Whirlpool Quay', [
    '........................',
    '........................',
    '..............#######...',
    '.....####.....#.....#...',
    '.....#..#.....#..####...',
    '.....#..#.....#..#......',
    '.....#..####..#..####...',
    '.###.#.....#..#.....#...',
    '.#S###.....#..###...##F.',
    '.###.#.....#..#.#...#...',
    '.....#..#######.#...#...',
    '.....#..#..#....#...##..',
    '.....#..#..#....#....#..',
    '.....####..#..#.######..',
    '...........#..#.........',
    '...........####.........',
    '........................',
  ]),
]);

export function mazeCourse(state) {
  return MAZE_COURSES.find(c => c.name === state.mapName) ?? MAZE_COURSES[0];
}

export function mazeProgress(tile, { remaining, start } = MAZE_COURSES[0]) {
  if (!remaining.has(tile)) return 0;
  return Math.max(0, Math.floor(100 * (1 - remaining.get(tile) / remaining.get(start))));
}
