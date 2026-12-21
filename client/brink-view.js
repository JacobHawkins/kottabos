import { brinkBounds, BRINK } from '../shared/brink.js';
import { sceneryFrame } from './field-surface.js';

const frost = 0xafffe4, ink = 0x231c45, coral = 0xef3446, sun = 0xffdf7e;

// Draw the full ice court once, then veil the excluded strips. The boundary
// moves continuously in world units and can cut straight through a tile.
export function drawBrink(g, state, pad, time, now) {
  const width = BRINK.width;
  const frame = sceneryFrame(time);
  const { inset, nextInset, warning, closing } = brinkBounds(now);
  for (let i = 0; i < 34; i++) {
    const x = i * 173 % (width + 2 * pad);
    const y = (frame * 2 + i * 79) % (width + 2 * pad);
    if (Math.min(x, y, width + pad * 2 - x, width + pad * 2 - y) > pad) continue;
    g.fillStyle(frost, .7).fillRect(x, y, 5, 5);
  }
  function band(inner, outer, color, alpha) {
    const start = pad + outer, end = pad + width - inner;
    const a = width - 2 * outer, b = width - 2 * inner, thickness = inner - outer;
    g.fillStyle(color, alpha).fillRect(start, start, a, thickness).fillRect(start, end, a, thickness)
      .fillRect(start, start + thickness, thickness, b).fillRect(end, start + thickness, thickness, b);
  }
  const size = width - inset * 2;
  const edge = pad + inset;
  band(inset, 0, ink, .86);
  if (warning || closing) {
    band(nextInset, inset, coral, frame % 2 ? .66 : .53);
    g.lineStyle(5, sun).strokeRect(pad + nextInset, pad + nextInset, width - 2 * nextInset, width - 2 * nextInset);
    for (let d = 32; d < size - 20; d += 48) {
      for (let j = 0; j < 4; j++) {
        const offset = edge + d - 12 + 3 * j;
        for (const dir of [-1, 1]) {
          const a = edge + (dir === 1 ? 0 : size) + dir * (6 + 3 * j);
          g.fillStyle(0xfff8d4).fillRect(a, offset, 4, 24 - j * 6).fillRect(offset, a, 24 - j * 6, 4);
        }
      }
    }
  }
  g.lineStyle(8, ink).strokeRect(edge, edge, size, size);
  g.lineStyle(4, warning || closing ? 0xff7441 : frost).strokeRect(edge, edge, size, size);
  for (let i = 0; i < 4; i++) {
    const x = edge + i % 2 * size, y = edge + Math.floor(i / 2) * size;
    g.fillStyle(ink).fillRect(x - 11, y - 11, 22, 22);
    g.fillStyle(warning ? coral : 0x2392a4).fillRect(x - 8, y - 8, 16, 16);
    g.fillStyle(warning ? sun : frost).fillRect(x - 5, y - 5, 10, 10);
  }
}
