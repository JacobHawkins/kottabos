import { PATTERNS, unpackPoint } from '../shared/pattern.js';

export function drawPattern(g, state, player, pen) {
  const shape = state.patterns[player?.traceIndex ?? 0];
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
