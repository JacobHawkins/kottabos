// A second, midnight palette over the harbor keeps exhaust and ranging stars legible.
export function drawLaunchRange(g, state, now, localId, pad) {
  const width = state.columns * state.cellSize, height = state.rows * state.cellSize;
  g.fillStyle(0x100f37, .78).fillRect(0, 0, width + 2 * pad, height + 2 * pad);
  for (let star = 0; star < 96; star++) {
    const x = pad + (star * 131) % width;
    const y = pad + (star * 67 + star * star) % height;
    const alpha = .55 + .25 * Math.sin(now / 650 + star);
    g.fillStyle(0xffedc4, alpha).fillRect(x, y, 2, 2);
    if (star % 7 === 0) {
      g.fillStyle(0xffcf87, alpha * .65).fillRect(x - 3, y, 8, 2).fillRect(x, y - 4, 2, 10);
    }
  }
  const spacing = Math.min(128, 448 / Math.max(1, state.laneCount));
  for (const p of Object.values(state.players)) {
    if (!p.participating) continue;
    const y = pad + p.lane - 9, local = p.id === localId;
    const paint = Number.parseInt(p.color.slice(1), 16);
    g.fillStyle(paint, local ? .15 : .04).fillRect(pad + 10, y - spacing * .4, width - 20, spacing * .8);
    g.lineStyle(local ? 2 : 1, paint, local ? .85 : .4).lineBetween(pad + 40, y, pad + 600, y);
    for (let x = 40; x <= 600; x += 70) {
      g.lineBetween(pad + x, y - 4, pad + x, y + 4);
      g.fillStyle(0xffdea1, .82).fillRect(pad + x - 1, y - 1, 3, 3);
    }
    if (state.gameStage === 'flight' && p.distance > 0) {
      const end = pad + Math.max(40, p.x - 25);
      g.lineStyle(8, paint, .15).lineBetween(pad + 40, y, end, y);
      g.lineStyle(2, paint, .9).lineBetween(pad + 40, y, end, y);
    }
  }
}

export function drawRocket(g, p, state, x, y, paint, now) {
  const alpha = p.connected ? 1 : .5;
  if (state.gameStage === 'flight' && p.charge > 0 && state.phase === 'playing') {
    const flame = 18 + 5 * Math.sin(now / 55 + p.lane);
    g.fillStyle(0xff9342, alpha * .3).fillCircle(x - 25, y, 13);
    g.fillStyle(0xff8446, alpha).fillTriangle(x - 18, y - 6, x - 18, y + 6, x - 18 - flame, y);
    g.fillStyle(0xffedaa, alpha).fillTriangle(x - 18, y - 3, x - 18, y + 3, x - 20 - flame * .55, y);
  }
  // Swept fins, brass housing, porthole and the shared pilot sprite.
  g.fillStyle(paint, alpha).fillTriangle(x - 15, y, x - 23, y - 15, x + 3, y - 5)
    .fillTriangle(x - 15, y, x - 23, y + 15, x + 3, y + 5);
  g.fillStyle(0x542f43, alpha).fillRect(x - 19, y - 6, 7, 12).fillEllipse(x, y + 1, 38, 20);
  g.fillStyle(0xffd58f, alpha).fillRect(x - 20, y - 5, 3, 9).fillEllipse(x, y, 38, 18);
  g.fillStyle(0x9a5550, alpha).fillRect(x - 15, y + 3, 29, 4);
  g.fillStyle(0xfff6ce, alpha).fillRect(x - 14, y - 6, 28, 3);
  g.fillStyle(paint, alpha).fillTriangle(x + 11, y - 8, x + 30, y, x + 11, y + 8);
  g.fillStyle(0x201634, alpha).fillCircle(x, y - 1, 12);
  g.lineStyle(2, 0xefad58, alpha).strokeCircle(x, y - 1, 12);
}
