import { PATTERNS, unpackPoint } from '../shared/pattern.js';
import { fieldSurface, brush, scatter, sceneryFrame } from './field-surface.js';
import { frame, GOLD, INK } from './landscape.js';

function drawTablet(p) {
  const { box, stamp } = p;
  frame(p, 0, 0, 224, 224);
  box(INK, 6, 6, 212, 211);
  box('#33425d', 8, 8, 208, 206);
  box('#252b50', 9, 9, 206, 204);
  const random = scatter(374);
  for (let i = 0; i < 240; i++) box('#2c3256', 10 + random(200), 10 + random(200), random(5) + 2);
  for (let x = 22; x < 210; x += 10) {
    for (let y = 22; y < 210; y += 10) box('#8b7889', x, y);
  }
  for (const x of [14, 209]) {
    for (const y of [14, 208]) {
      stamp(['...a...', '..aba..', '.abcba.', 'abcwcba', '.abcba.', '..aba..', '...a...'],
        { a: GOLD, b: '#21818c', c: '#56efdb', w: '#fff5bd' }, x - 3, y - 3);
    }
  }
}

export function drawPattern(g, state, player, pen) {
  const shape = state.patterns[state.patternIndex];
  const outline = PATTERNS[shape];
  if (!outline) return;
  fieldSurface(g.scene, 'tablet', drawTablet);
  g.lineStyle(14, 0xecd3a6, .13).strokePoints(outline);
  g.lineStyle(2, 0xe9d0ad).strokePoints(outline);
  const start = outline[0];
  const spark = 1 + (sceneryFrame(state.roundElapsedMs) % 4);
  for (const x of [28, 418]) for (const y of [28, 416]) {
    g.fillStyle(0xffefac).fillRect(x - spark, y, spark * 2, 2).fillRect(x, y - spark, 2, spark * 2);
  }
  g.lineStyle(3, 0xffc061).strokeCircle(start.x, start.y, 13);
  g.fillStyle(0xffc061).fillTriangle(start.x - 4, start.y - 19, start.x + 4, start.y - 19, start.x, start.y - 13);
  if (!player) return;
  const ink = Number.parseInt(player.color.slice(1), 16);
  g.lineStyle(5, ink).beginPath().moveTo(start.x, start.y);
  for (const sample of player.trail) {
    const { x, y } = unpackPoint(sample);
    g.lineTo(x, y);
  }
  g.lineTo(pen.x, pen.y).strokePath();
  g.fillStyle(ink, .2).fillCircle(pen.x, pen.y, 16);
  g.fillStyle(0x191327).fillCircle(pen.x, pen.y, 10);
  g.fillStyle(ink).fillCircle(pen.x, pen.y, 7).lineStyle(2, 0xfff6d9).strokeCircle(pen.x, pen.y, 8);
  g.fillStyle(0xffffff).fillRect(pen.x - 3, pen.y - 4, 3, 3);
}

function attemptCard(attempt) {
  const card = document.createElement('figure');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 224;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', attempt.name + '’s attempt at the ' + attempt.shape);
  const ctx = canvas.getContext('2d');
  drawTablet(brush(ctx));
  ctx.scale(.5, .5);
  ctx.lineCap = ctx.lineJoin = 'round';
  function stroke(points, color, width) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const { x, y } of points.slice(1)) ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.setLineDash([9, 10]);
  stroke(PATTERNS[attempt.shape], '#c6a982', 4);
  if (attempt.trail.length) {
    ctx.setLineDash([]);
    stroke(attempt.trail.map(unpackPoint), attempt.color, 8);
  }
  const caption = document.createElement('figcaption');
  const name = document.createElement('strong');
  name.textContent = attempt.name;
  const accuracy = document.createElement('span');
  accuracy.textContent = attempt.accuracy + '%';
  caption.append(name, accuracy);
  const detail = document.createElement('small');
  detail.textContent = attempt.shape;
  if (!attempt.trail.length) detail.textContent += ' · No ink';
  if (attempt.creative) detail.textContent += ' · +1 creativity';
  if (attempt.speedBonus) detail.textContent += ' · +' + attempt.speedBonus + ' speed';
  if (attempt.creative || attempt.speedBonus) card.classList.add('bonus');
  caption.append(detail);
  card.append(canvas, caption);
  return card;
}

export function renderPatternGallery(state) {
  const review = state.gameId === 'pattern' && state.phase === 'playing' && state.gameStage === 'gallery';
  const winners = state.gameId === 'pattern' && state.phase === 'results' && state.winnerIds.length > 0;
  const gallery = document.getElementById('pattern-gallery');
  const podium = document.getElementById('pattern-winners');
  gallery.hidden = !review;
  podium.hidden = !winners;
  if (!review && !winners) {
    gallery.removeAttribute('data-prompt');
    podium.removeAttribute('data-prompt');
    return;
  }
  const panel = review ? gallery : podium;
  const prompt = [state.code, state.round, state.patternIndex].join('-');
  if (panel.dataset.prompt === prompt) return;
  panel.dataset.prompt = prompt;
  const attempts = [...state.patternGallery].sort((a, b) => b.accuracy - a.accuracy);
  panel.querySelector('.pattern-grid').replaceChildren(...attempts.map(attemptCard));
  panel.querySelector('h3').textContent = review
    ? 'Shape ' + (state.patternIndex + 1) + ' of ' + state.patterns.length + ' · ' + state.patterns[state.patternIndex]
    : attempts.length === 1 ? 'Winner’s latest drawing' : 'Winners’ latest drawings';
}
