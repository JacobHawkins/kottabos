import { drawScenery, reduceMotion, sceneryFrame, SCENERY_MS } from './village-scenery.js';

// Centers of the glints in title.png, with staggered starts from left to right.
const glints = [[10, 21, 0], [38, 14, 2], [45, 3, 4], [78, 35, 7], [102, 3, 12],
  [135, 22, 15], [125, 12, 19], [116, 14, 21], [27, 12, 24]];

function sparkle(ctx, frame) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const [x, y, offset] of glints) {
    const size = [2, 4, 6, 5, 3, 1][(frame + 28 - offset) % 28];
    if (!size) continue;
    // A white star opens, then sheds four little gold pixels.
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - size, y, size * 2 + 1, 1);
    ctx.fillRect(x, y - size, 1, size * 2 + 1);
    if (size < 3) continue;
    ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = '#ffdf69';
    const d = 8 - size;
    for (const dx of [-d, d]) for (const dy of [-d, d]) ctx.fillRect(x + dx, y + dy, 1, 1);
  }
}

// Keep the title independent of the lazy-loaded Phaser renderer.
export function setupTitle(home, village, stars) {
  const scenery = village.getContext('2d'), shine = stars.getContext('2d');
  const box = (color, x, y, w, h) => {
    scenery.fillStyle = '#' + color.toString(16).padStart(6, '0');
    scenery.fillRect(x, y, w, h);
  };
  let timer;
  function draw() {
    const frame = sceneryFrame(performance.now());
    scenery.clearRect(0, 0, village.width, village.height);
    drawScenery(box, frame);
    sparkle(shine, frame);
  }
  function refresh() {
    clearInterval(timer);
    if (home.hidden || document.hidden) return;
    draw();
    if (!reduceMotion.matches) timer = setInterval(draw, SCENERY_MS);
  }
  document.addEventListener('visibilitychange', refresh);
  reduceMotion.addEventListener('change', refresh);
  return visible => {
    if (home.hidden === !visible) return;
    home.hidden = !visible;
    refresh();
  };
}
