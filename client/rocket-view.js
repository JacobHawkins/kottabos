// Horizontal lanes keep every rocket and its distance visible through launch.
export function drawLaunchRange(g, state, now, localId, pad) {
  const width = state.columns * state.cellSize, height = state.rows * state.cellSize;
  g.fillStyle(0x132435).fillRoundedRect(pad, pad, width, height, 8);
  for (let star = 0; star < 72; star++) {
    const x = pad + 8 + (star * 131) % (width - 16);
    const y = pad + 8 + (star * 67 + star * star) % (height - 16);
    g.fillStyle(0xe1edff, .25 + (star % 4) * .13).fillCircle(x, y, star % 5 === 0 ? 1.7 : 1);
  }
  const spacing = 448 / Math.max(1, state.laneCount);
  for (const p of Object.values(state.players)) {
    if (!p.participating) continue;
    const y = pad + p.lane - 9, local = p.id === localId;
    const paint = Number.parseInt(p.color.slice(1), 16);
    g.fillStyle(paint, local ? .13 : .055).fillRoundedRect(pad + 10, y - spacing * .34, width - 20, spacing * .68, 5);
    g.lineStyle(1, paint, .35).lineBetween(pad + 40, y, pad + 600, y);
    for (let x = 40; x <= 600; x += 70) g.lineBetween(pad + x, y - 3, pad + x, y + 3);
    if (state.gameStage === 'flight' && p.distance > 0) {
      g.lineStyle(3, paint, .55).lineBetween(pad + 40, y, pad + Math.max(40, p.x - 18), y);
    }
  }
  if (state.gameStage === 'fueling') {
    g.fillStyle(0x284756).fillRoundedRect(pad + 10, pad + height - 16, width - 20, 4, 2);
    const progress = Math.max(0, Math.min(1, now / state.stageEndsMs));
    g.fillStyle(0xffbe74).fillRect(pad + 10, pad + height - 16, (width - 20) * progress, 4);
  }
}

export function drawRocket(character, g, p, state, local, position, now, pad) {
  character.container.setVisible(p.participating);
  if (!p.participating) return;
  const x = pad + position.x, y = pad + position.y - 9, paint = Number.parseInt(p.color.slice(1), 16);
  const alpha = p.connected ? 1 : .5;
  const flying = state.gameStage === 'flight';
  if (flying && p.charge > 0 && state.phase === 'playing') {
    const flame = 12 + 4 * Math.sin(now / 55 + p.lane);
    g.fillStyle(0xff914c, alpha).fillTriangle(x - 15, y - 4, x - 15, y + 4, x - 15 - flame, y);
    g.fillStyle(0xffedaa, alpha).fillTriangle(x - 15, y - 2, x - 15, y + 2, x - 16 - flame * .55, y);
  }
  g.fillStyle(paint, alpha).fillTriangle(x - 14, y, x - 19, y - 12, x + 2, y - 4)
    .fillTriangle(x - 14, y, x - 19, y + 12, x + 2, y + 4);
  g.fillStyle(0xe2e9e6, alpha).fillEllipse(x, y, 36, 16);
  g.fillStyle(paint, alpha).fillTriangle(x + 9, y - 7, x + 24, y, x + 9, y + 7);
  g.fillStyle(0x698795, alpha).fillRect(x - 18, y - 4, 4, 8);
  // The shared numbered avatar doubles as the cockpit window.
  character.container.setPosition(x, y + 8).setRotation(0).setDepth(10 + y).setAlpha(alpha).setScale(.62);
  character.ring.setVisible(local);
  const metric = flying ? p.distance + ' m' : p.charge + ' fuel';
  character.label.setVisible(true).setFontSize(26).setText((local ? 'YOU' : character.number) + ' · ' + metric);
  const labelHalf = character.label.width * .62 / 2;
  const center = Math.max(pad + labelHalf, Math.min(pad + state.columns * state.cellSize - labelHalf, x));
  character.label.setPosition((center - x) / .62, -46);
}
