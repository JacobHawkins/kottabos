// All outlines are closed and start at their highest point, in a 448px square.
const circle = Array.from({ length: 96 }, (_, i) => {
  const angle = i * Math.PI / 48 - Math.PI / 2;
  return [224 + 142 * Math.cos(angle), 224 + 142 * Math.sin(angle)];
});
const paths = {
  circle,
  triangle: [[224, 64], [387, 358], [61, 358]],
  square: [[224, 82], [366, 82], [366, 366], [82, 366], [82, 82]],
  star: [[224, 44], [270, 167], [402, 172], [298, 254], [334, 382],
    [224, 308], [114, 382], [150, 254], [46, 172], [178, 167]],
  tree: [[224, 46], [304, 156], [267, 156], [343, 242], [294, 242], [373, 324],
    [247, 324], [247, 388], [201, 388], [201, 324], [75, 324], [154, 242],
    [105, 242], [181, 156], [144, 156]],
};
export const PATTERNS = Object.fromEntries(Object.entries(paths).map(([name, vertices]) => {
  const points = [...vertices, vertices[0]].map(([x, y]) => ({ x, y }));
  return [name, points];
}));
export const SHAPE_MS = 15_000;
export const GALLERY_MS = 6_000;
export const SHAPES_PER_ROUND = 3;
export function packPoint(x, y) { return (Math.round(x) << 10) | Math.round(y); }
export function unpackPoint(value) { return { x: value >> 10, y: value & 1023 }; }
