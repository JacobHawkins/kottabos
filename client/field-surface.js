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
  return { box, oval, stamp, copy };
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
