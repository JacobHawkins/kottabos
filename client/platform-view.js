import { TILE_WARNING, TILE_GONE, TILE_WARNING_MS } from '../shared/constants.js';

// A shallow viewing angle leaves the far shore visible without skewing
// horizontal movement. Feet and tile boundaries use the very same projection.
export function courtY(y, arena, pad) {
  return pad + arena.height * .18 + y * .8;
}

function paintFloor(texture, stone, fracture, state, arena, pad) {
  const ctx = texture.context;
  const { columns, width, height, tileSize: size } = arena;
  const source = stone && stone.width / 2;
  const top = courtY(0, arena, pad);
  const step = size * .8;
  ctx.clearRect(0, 0, width + pad * 2, height + pad * 2);
  const shade = ctx.createRadialGradient(width * .22, top, 0, width * .22, top, width);
  shade.addColorStop(0, '#ffde8e66');
  shade.addColorStop(.45, '#bb665018');
  shade.addColorStop(1, '#281d5577');
  for (let i = 0; i < state.tiles.length; i++) {
    if (state.tiles[i] === TILE_GONE) continue;
    const col = i % columns, row = Math.floor(i / columns);
    const x = pad + col * size, y = Math.round(top + row * step);
    const h = Math.round(top + (row + 1) * step) - y;
    const sun = col % 3 === 0 && row % 3 === 0;
    const slab = sun ? 1 : [0, 2, 3][(col + 2 * row) % 3];
    // Recessed masonry below the lip becomes visible when a neighbor falls.
    if (state.tiles[i + columns] === TILE_GONE || i + columns >= state.tiles.length) {
      ctx.fillStyle = '#16102e80';
      ctx.fillRect(x, y + h, size, 17);
      if (stone) ctx.drawImage(stone, 0, 10, source, source / 4, x, y + h, size, 13);
      ctx.fillStyle = '#3d2036ad';
      ctx.fillRect(x, y + h, size, 13);
      ctx.fillStyle = '#311c32b0';
      ctx.fillRect(x, y + h + 7, size, 2);
      ctx.fillRect(x + size - 2, y + h, 2, 12);
    }
    ctx.fillStyle = '#644452';
    ctx.fillRect(x, y, size, h);
    if (state.tiles[i] === TILE_WARNING) {
      if (fracture) {
        ctx.save();
        ctx.translate(x + size / 2, y + h / 2);
        ctx.scale(i % 2 ? 1 : -1, row % 2 ? 1 : -1);
        ctx.drawImage(fracture, -size / 2, -h / 2, size, h);
        ctx.restore();
      } else {
        ctx.fillStyle = '#ca451e';
        ctx.fillRect(x + 1, y + 1, size - 2, h - 2);
      }
      continue;
    }
    if (stone) ctx.drawImage(stone, slab % 2 * source, Math.floor(slab / 2) * source, source, source, x, y, size, h);
    else {
      ctx.fillStyle = '#d2ad87';
      ctx.fillRect(x + 1, y + 1, size - 2, h - 2);
    }
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, size, h);
  }
  texture.refresh();
}

export function createFloor(scene) {
  const texture = scene.textures.createCanvas('floor', scene.scale.width, scene.scale.height);
  const image = scene.add.image(0, 0, 'floor').setOrigin(0).setDepth(-2);
  const stone = scene.textures.exists('stone') && scene.textures.get('stone').getSourceImage();
  const fracture = scene.textures.exists('fracture') && scene.textures.get('fracture').getSourceImage();
  let previous = [];
  return {
    image,
    draw(state, arena, pad, time) {
      const { width, height } = scene.scale;
      const resized = texture.width !== width || texture.height !== height;
      if (resized) {
        texture.setSize(width, height);
        image.setSizeToFrame();
      }
      // Texture work is proportional to floor changes, not the frame rate.
      if (resized || previous.length !== state.tiles.length ||
          previous.some((tile, i) => tile !== state.tiles[i])) {
        paintFloor(texture, stone, fracture, state, arena, pad);
        previous = Array.from(state.tiles);
      }
      const g = scene.board;
      for (let i = 0; i < state.tiles.length; i++) {
        if (state.tiles[i] !== TILE_WARNING) continue;
        const x = pad + (i % arena.columns) * arena.tileSize;
        const y = courtY(Math.floor(i / arena.columns) * arena.tileSize, arena, pad);
        const remaining = Math.max(0, Math.min(1, (state.tileGoneAtMs[i] - state.roundElapsedMs) / TILE_WARNING_MS));
        const pulse = .5 + .5 * Math.sin(time / 95);
        g.lineStyle(2, 0xffbf5c, .4 + pulse * .6).strokeRect(x + 1, y + 1, 62, 49);
        g.fillStyle(0x31172a).fillRect(x + 6, y + 41, 52, 7);
        g.fillStyle(0xffefaa).fillRect(x + 8, y + 43, 48 * remaining, 3);
      }
    },
  };
}
