import { PLAYER_COLORS } from '../shared/constants.js';
import { BITES } from '../shared/bites.js';
import { fieldSurface, illustration } from './field-surface.js';

const meadow = illustration(new URL('./assets/art/meadow.webp', import.meta.url));

function mosaic(ctx, stone, pad, width, height) {
  ctx.fillStyle = '#0909248c';
  ctx.fillRect(pad - 7, pad + 9, width + 14, height + 10);
  ctx.fillStyle = '#654049';
  ctx.fillRect(pad - 7, pad - 5, width + 14, height + 17);
  ctx.fillStyle = '#a97651';
  ctx.fillRect(pad - 7, pad - 7, width + 14, height + 14);
  ctx.strokeStyle = '#ffe493';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad - 5, pad - 5, width + 10, height + 10);
  const shade = ctx.createLinearGradient(pad, pad, pad + width * .5, pad + height);
  shade.addColorStop(0, '#f7c6751c');
  shade.addColorStop(.5, '#1e244d31');
  shade.addColorStop(1, '#170d353d');

  // Repaint only slabs that change hands. Store numbers and no room references.
  const owners = [];
  return state => {
    const size = state.cellSize;
    ctx.save();
    ctx.font = 'bold 25px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < state.tiles.length; i++) {
      const seat = state.tiles[i];
      if (owners[i] === seat) continue;
      owners[i] = seat;
      const col = i % state.columns, row = Math.floor(i / state.columns);
      const x = pad + col * size, y = pad + row * size;
      ctx.fillStyle = '#25203a';
      ctx.fillRect(x, y, size, size);
      if (stone) {
        const sun = col % 5 === 0 && row % 3 === 0;
        const slab = sun ? 1 : [0, 2, 3][(col + row * 2) % 3];
        const sourceSize = stone.width / 2;
        ctx.drawImage(stone, slab % 2 * sourceSize, Math.floor(slab / 2) * sourceSize,
          sourceSize, sourceSize, x + 1, y + 1, size - 2, size - 2);
      }
      ctx.fillStyle = shade;
      ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
      if (!seat) {
        ctx.fillStyle = '#23325380';
        ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
      } else {
        const pigment = PLAYER_COLORS[seat - 1];
        ctx.fillStyle = pigment + 'bc';
        ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
        ctx.strokeStyle = pigment;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 5, size - 10, size - 10);
        ctx.strokeStyle = '#35182e73';
        ctx.strokeRect(x + 7, y + 7, size - 14, size - 14);
        ctx.fillStyle = '#fff4d3ad';
        for (const dx of [8, size - 12]) {
          for (const dy of [8, size - 12]) ctx.fillRect(x + dx, y + dy, 4, 4);
        }
        // The actual seat number distinguishes similar colors even in a crowd.
        ctx.fillStyle = '#1d1c3c';
        ctx.fillText(String(seat).padStart(2, '0'), x + size / 2, y + size / 2 + 9);
      }
    }
    ctx.restore();
  };
}

export function drawTerritory(g, state, pad) {
  const paint = fieldSurface(g.scene, 'mosaic', (ctx, width, height) => {
    const textures = g.scene.textures;
    const stone = textures.exists('stone') && textures.get('stone').getSourceImage();
    return mosaic(ctx, stone, pad, width - pad * 2, height - pad * 2);
  });
  paint(state);
}

function drawBite(g, bite, x, y, time) {
  const r = BITES[bite.kind].radius;
  g.fillStyle(0x171433, .65).fillEllipse(x + 1, y + 7, 2 * r + 2, 8);
  if (bite.kind === 'firefly') {
    const pulse = (Math.sin(time / 85 + bite.y) + 1) / 2;
    g.fillStyle(0xffcb32, .12 + pulse * .15).fillCircle(x, y, 19);
    g.fillStyle(0xffe758, .5).fillCircle(x, y, 11);
    for (const side of [-1, 1]) {
      const wingY = y - 2 - 4 * pulse;
      g.fillStyle(0x303452).fillEllipse(x + side * 7, wingY, 13, 8);
      g.fillStyle(0xd9fbff).fillEllipse(x + side * 7, wingY, 11, 6);
    }
    g.fillStyle(0x3a223f).fillRoundedRect(x - 5, y - 9, 10, 18, 4);
    g.fillStyle(0xffb632).fillRect(x - 4, y - 2, 8, 9);
    g.fillStyle(0xffffb4).fillRect(x - 3, y - 1, 6, 6);
  } else if (bite.kind === 'berry') {
    g.fillStyle(0x2e1638).fillTriangle(x - 5, y, x + 3, y - 12, x + 13, y - 12);
    g.fillStyle(0xbaf174).fillTriangle(x - 2, y, x + 3, y - 11, x + 10, y - 11);
    for (const [dx, dy] of [[-5, -2], [4, -2], [0, 4]]) {
      g.fillStyle(0x301334).fillCircle(x + dx, y + dy, 6);
      g.fillStyle(0xdb2453).fillCircle(x + dx, y + dy, 5);
      g.fillStyle(0xff89aa).fillCircle(x + dx - 1, y + dy - 1, 3);
      g.fillStyle(0xffecd8).fillRect(x + dx - 2, y + dy - 3, 2, 2);
    }
  } else {
    g.fillStyle(0x362037).fillCircle(x, y, 9);
    g.fillStyle(0xc26428).fillCircle(x, y, 7);
    g.fillStyle(0xffc962).fillCircle(x, y - 2, 6);
    g.fillStyle(0xfff4bb).fillRect(x - 4, y - 5, 5, 3);
    g.fillStyle(0x9d461e).fillRect(x - 3, y, 3, 3).fillRect(x + 2, y - 3, 2, 2);
  }
}

export function drawMeadow(g, state, pad, time) {
  const art = meadow();
  fieldSurface(g.scene, art ? 'meadow' : 'meadow-loading', (ctx, width, height) => {
    ctx.fillStyle = '#20463e';
    ctx.fillRect(0, 0, width, height);
    if (art) ctx.drawImage(art, 0, 0, width, height);
    ctx.fillStyle = '#0e29433d';
    ctx.fillRect(pad, pad, width - 2 * pad, height - 2 * pad);
    ctx.strokeStyle = '#ffe5a4a6';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad - 1, pad - 1, width - 2 * pad + 2, height - 2 * pad + 2);
  });
  for (const bite of state.entities) drawBite(g, bite, pad + bite.x, pad + bite.y, time);
}
