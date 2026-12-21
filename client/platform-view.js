import { TILE_WARNING, TILE_GONE, TILE_WARNING_MS } from '../shared/constants.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// Stage the tide and masonry once. Repaint only at a change of fracture
// stage, including when the last tile on an exposed lip drops away.
export function createFloor(scene) {
  const texture = scene.textures.createCanvas('floor', scene.scale.width, scene.scale.height);
  const image = scene.add.image(0, 0, 'floor').setOrigin(0).setDepth(-2);
  const atlas = scene.textures.get('tiles').getSourceImage();
  let previous = [], oldMap, oldRound;
  const falling = new Map();

  return {
    image,
    draw(state, arena, pad, time) {
      const { width, height } = scene.scale;
      const { columns, tileSize: size } = arena;
      const now = state.roundElapsedMs;
      const resized = texture.width !== width || texture.height !== height;
      const g = scene.board;
      if (resized || oldMap !== state.mapName || oldRound !== state.round) {
        previous = [];
        falling.clear();
        oldMap = state.mapName;
        oldRound = state.round;
        texture.setSize(width, height);
        image.setSizeToFrame();
      }
      const brink = state.gameId === 'brink';
      const tiles = state.tiles.map((v, i) => {
        if (brink) return 7;
        if (v === TILE_GONE) {
          if (previous[i] >= 4) falling.set(i, now);
          return -1;
        }
        if (v === TILE_WARNING) return 6 - Math.min(2, Math.floor((state.tileGoneAtMs[i] - now) * 3 / TILE_WARNING_MS));
        return (i * 5 + Math.floor(i / columns) * 2) % 4;
      });
      if (!previous.length || previous.some((v, i) => v !== tiles[i])) {
        const ctx = texture.context;
        ctx.imageSmoothingEnabled = false;
        for (let x = 0; x < width; x += 192) for (let y = 0; y < height; y += 192) {
          ctx.drawImage(atlas, brink ? 64 : 0, 16, 64, 64, x, y, 192, 192);
        }
        tiles.forEach((tile, i) => {
          if (tile < 0) return;
          const x = pad + i % columns * size, y = pad + Math.floor(i / columns) * size;
          if (!brink && (tiles[i + columns] === -1 || i + columns >= tiles.length)) {
            ctx.fillStyle = '#30203e';
            ctx.fillRect(x, y + size, size, 16);
            ctx.fillStyle = '#854353';
            ctx.fillRect(x + 3, y + size, size - 6, 12);
            ctx.fillStyle = '#b46448';
            ctx.fillRect(x + 3, y + size, size - 6, 5);
          }
          ctx.drawImage(atlas, tile * 16, 0, 16, 16, x, y, size, size);
        });
        if (brink) {
          ctx.fillStyle = '#7fbaef44';
          ctx.fillRect(pad, pad, arena.width, arena.height);
        }
        texture.refresh();
        previous = tiles;
      }
      if (brink) return;
      const frame = reduce.matches ? 0 : Math.floor(time / 180);
      for (let i = 0; i < 42; i++) {
        const x = (i * 153 + frame * 2) % width, y = i * 49 % height;
        if (x > pad - 16 && x < width - pad && y > pad - 6 && y < height - pad + 18) continue;
        g.fillStyle(0x82ead7, .65).fillRect(x, y, 9, 3);
        if ((frame + i) % 8 === 1) g.fillStyle(0xfffcdc).fillRect(x + 3, y - 3, 3, 9);
      }
      for (const [i, start] of falling) {
        const t = (now - start) / 460;
        if (t >= 1 || reduce.matches) { falling.delete(i); continue; }
        const x = pad + (i % columns + .5) * size, y = pad + (Math.floor(i / columns) + .5) * size;
        for (let j = 0; j < 6; j++) {
          g.fillStyle(j % 2 ? 0xffbd5a : 0xe55b36, 1 - t)
            .fillRect(x - 27 + j * 9, y - 12 + (j % 2) * 12 + 29 * t * t, 8, 9);
        }
        g.lineStyle(4, 0xb9fff1, 1 - t).strokeEllipse(x, y + 14, 18 + 42 * t, 8 + 22 * t);
      }
      state.tiles.forEach((value, i) => {
        if (value !== TILE_WARNING) return;
        const x = pad + (i % arena.columns) * size, y = pad + Math.floor(i / arena.columns) * size;
        const remaining = Math.max(0, Math.min(1, (state.tileGoneAtMs[i] - now) / TILE_WARNING_MS));
        g.lineStyle(3, frame % 2 ? 0xfff695 : 0xffbf55).strokeRect(x + 2, y + 2, size - 4, size - 4);
        g.fillStyle(0x31172a).fillRect(x + 6, y + size - 12, size - 12, 8);
        g.fillStyle(0xffefaa).fillRect(x + 8, y + size - 10, (size - 16) * remaining, 4);
      });
    },
  };
}
