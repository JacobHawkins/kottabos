// One opaque, reusable half-resolution canvas sits under live Phaser markers.
// All art coordinates here are integer pixels. World coordinates are twice that.
export function fieldSurface(scene, key, paint) {
  const width = scene.scale.width / 2, height = scene.scale.height / 2;
  if (!scene.fieldUnderlay) {
    const texture = scene.textures.createCanvas('field-surface', width, height);
    scene.fieldUnderlay = scene.add.image(0, 0, texture).setOrigin(0).setDepth(-1).setScale(2);
  }
  const surface = scene.fieldUnderlay;
  surface.setVisible(true);
  const texture = surface.texture;
  if (surface.name !== key || texture.width !== width || texture.height !== height) {
    texture.setSize(width, height);
    surface.setSizeToFrame().setName(key);
    texture.context.clearRect(0, 0, width, height);
    surface.details = paint(brush(texture.context), width, height);
  }
  return surface.details;
}

// Round centers before rasterizing. Overlap and shading come from small,
// flat clusters without gradients or antialiasing, even on scaled canvases.
// Five columns per glyph, high bit at the top. Unlike a scaled system font
// the captions land on exactly the same pixels as their scenery.
const glyphs = {
  A: [63,72,72,72,63], B: [127,73,73,73,54], C: [62,65,65,65,34], D: [127,65,65,34,28],
  E: [127,73,73,73,65], F: [127,72,72,72,64], G: [62,65,73,73,46], H: [127,8,8,8,127],
  I: [65,65,127,65,65], J: [6,1,1,1,126], K: [127,8,20,34,65], L: [127,1,1,1,1],
  M: [127,32,16,32,127], N: [127,32,16,8,127], O: [62,65,65,65,62], P: [127,72,72,72,48],
  Q: [62,65,69,66,61], R: [127,72,76,74,49], S: [49,73,73,73,70], T: [64,64,127,64,64],
  U: [126,1,1,1,126], V: [124,2,1,2,124], W: [127,2,4,2,127], X: [99,20,8,20,99],
  Y: [96,16,15,16,96], Z: [67,69,73,81,97],
  0: [62,69,73,81,62], 1: [1,33,127,1,1], 2: [33,67,69,73,49], 3: [34,65,73,73,54],
  4: [12,20,36,127,4], 5: [114,81,81,81,78], 6: [62,73,73,73,6], 7: [64,71,72,80,96],
  8: [54,73,73,73,54], 9: [48,73,73,73,62],
  '?': [32,64,69,72,48], '!': [0,0,125], '/': [3,4,8,16,96], ':': [0,0,54,54],
  '.': [0,0,3,3], '+': [8,8,62,8,8], '-': [8,8,8,8,8], '#': [20,62,20,62,20],
  '↑': [16,32,127,32,16], '↓': [4,2,127,2,4], '→': [8,8,42,28,8], '←': [8,28,42,8,8],
};

export function brush(ctx) {
  function box(color, x, y, w = 1, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function oval(color, x, y, rx, ry = rx) {
    for (let d = -ry; d <= ry; d++) {
      const r = Math.round(rx * Math.sqrt(1 - d * d / ((ry + .25) ** 2)));
      box(color, x - r, y + d, r * 2 + 1);
    }
  }
  function stamp(rows, colors, x, y, size = 1) {
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const color = colors[row[dx]];
        if (color) box(color, x + dx * size, y + dy * size, size, size);
      }
    });
  }
  function copy() {
    const backing = document.createElement('canvas');
    backing.width = ctx.canvas.width;
    backing.height = ctx.canvas.height;
    backing.getContext('2d').drawImage(ctx.canvas, 0, 0);
    return () => ctx.drawImage(backing, 0, 0);
  }
  function text(label, x, y, color, size = 1) {
    const line = String(label).toUpperCase();
    x = Math.round(x - (line.length * 6 - 1) * size / 2);
    y = Math.round(y - 3.5 * size);
    for (const char of line) {
      const bits = glyphs[char];
      for (let col = 0; col < (bits?.length ?? 0); col++) {
        for (let row = 0; row < 7; row++) {
          if (bits[col] & (64 >> row)) box(color, x + col * size, y + row * size, size, size);
        }
      }
      x += 6 * size;
    }
  }
  return { box, oval, stamp, copy, text };
}

// Keep foliage and stars in the same places across frames and reconnections.
export function scatter(seed) {
  return limit => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed * limit / 4294967296);
  };
}

const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const sceneryFrame = (time, interval = 150) => reduced?.matches ? 0 : Math.floor(time / interval);
