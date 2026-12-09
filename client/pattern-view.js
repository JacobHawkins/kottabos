import { PATTERNS, unpackPoint } from '../shared/pattern.js';

export function drawPattern(g, state, player, pen) {
  const shape = state.patterns[state.patternIndex];
  const outline = PATTERNS[shape];
  if (!outline) return;
  g.fillStyle(0x142b37).fillRoundedRect(4, 4, 440, 440, 14);
  for (let x = 24; x < 448; x += 20) {
    for (let y = 24; y < 448; y += 20) g.fillStyle(0x365360).fillCircle(x, y, 1);
  }
  g.lineStyle(12, 0x68838b, .35).strokePoints(outline);
  g.lineStyle(2, 0xc9d9d6).strokePoints(outline);
  const start = outline[0];
  g.lineStyle(2, 0xffd995).strokeCircle(start.x, start.y, 11);
  if (!player) return;
  const ink = Number.parseInt(player.color.slice(1), 16);
  g.lineStyle(4, ink).beginPath().moveTo(start.x, start.y);
  for (const sample of player.trail) {
    const { x, y } = unpackPoint(sample);
    g.lineTo(x, y);
  }
  g.lineTo(pen.x, pen.y).strokePath();
  g.fillStyle(ink).fillCircle(pen.x, pen.y, 7).lineStyle(2, 0xffffff).strokeCircle(pen.x, pen.y, 8);
}

function attemptCard(attempt) {
  const card = document.createElement('figure');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 224;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', attempt.name + '’s attempt at the ' + attempt.shape);
  const ctx = canvas.getContext('2d');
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
  stroke(PATTERNS[attempt.shape], '#657b83', 4);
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
  detail.textContent = attempt.trail.length ? attempt.shape : attempt.shape + ' · No ink';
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
