// One canvas beneath the live markers. Paint the scenery on entry or when
// its illustration first becomes available, never in the movement loop.
export function fieldSurface(scene, key, paint) {
  const { width, height } = scene.scale;
  if (!scene.fieldUnderlay) {
    const texture = scene.textures.createCanvas('field-surface', width, height);
    scene.fieldUnderlay = scene.add.image(0, 0, texture).setOrigin(0).setDepth(-1);
  }
  const surface = scene.fieldUnderlay;
  surface.setVisible(true);
  const texture = surface.texture;
  if (surface.name !== key || texture.width !== width || texture.height !== height) {
    texture.setSize(width, height);
    surface.setSizeToFrame().setName(key);
    const ctx = texture.context;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    surface.details = paint(ctx, width, height);
    ctx.restore();
  }
  return surface.details;
}

// Defer downloads until a round needs the image. A slow or failed request
// leaves the contrasting base color in place, with every game cue usable.
export function illustration(url) {
  let image;
  return () => {
    if (!image) {
      image = new Image();
      image.src = url;
    }
    return image.complete && image.naturalWidth ? image : null;
  };
}
