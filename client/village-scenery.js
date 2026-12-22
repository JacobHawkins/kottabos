// Both the title and the game draw over the same 288 × 192 village.
const ink = 0x272340, honey = 0xffc95a, cream = 0xffefb0;
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const SCENERY_MS = 140;
export const sceneryFrame = time => reduceMotion.matches ? 0 : Math.floor(time / SCENERY_MS);

export function drawScenery(box, frame, waterfallLit = false) {
  // The static canopy is baked. Only a few clusters turn in the wind.
  for (let i = 0; i < 33; i++) {
    const x = i < 15 ? 4 + i * 19 : i % 2 ? 4 : 281;
    const y = i < 15 ? 3 : 11 + (i - 15) * 9;
    const shift = (frame + i * 3) % 7 < 2 ? 1 : 0;
    box(0x328955, x, y + 1, 4, 2);
    box(0x89cb55, x + shift, y, 3, 2);
    box(0xbee45a, x + shift + 2, y - 1, 2, 1);
  }
  for (let i = 0; i < 4; i++) {
    box((frame + i) % 4 === 1 ? 0xffffff : honey, (i % 2 ? 216 : 66) + 2, i < 2 ? 51 : 96, 2, 2);
  }
  for (const side of [0, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = (side ? 226 : 25) + i * 6;
      const sway = (frame + i) % 9 < 3 ? 1 : 0;
      box(0x328955, x, 144, 1, 4);
      box(0xff8586, x - 1 + sway, 143, 3, 2);
      box(cream, x + sway, 142, 1, 2);
    }
    const x = (side ? 243 : 39) + Math.round(Math.sin(frame / 10 + side) * 10);
    const y = 134 + Math.round(Math.sin(frame / 7) * 9);
    box(ink, x, y, 3, 2);
    box(honey, x + 1, y, 1, 2);
    box(cream, x, y - 1, frame % 2 + 1, 1);
  }
  // Spring flowing over the cliff at the foot of the island.
  const foam = waterfallLit ? 0xffcbf1 : 0x6aede1;
  box(waterfallLit ? 0x8729b4 : 0x21649b, 131, 166, 26, 26);
  box(waterfallLit ? 0xff4ba1 : 0x32bfc2, 132, 167, 24, 25);
  for (let i = 0; i < 8; i++) {
    const x = 132 + i * 3;
    box(foam, x, 166, 2, 2);
    box(i % 2 ? foam : waterfallLit ? 0xd431ad : 0x1d95b0, x, 176, 2, 16);
    box(0xfffbdb, x, 176 + (frame * 2 + i * 5) % 14, 1, 3);
    box(foam, x, 190 - (frame + i) % 3, 3, 4);
    if (waterfallLit) {
      const y = 171 - (frame + i * 7) % 19;
      box(honey, x, y - 1, 1, 5);
      box(cream, x - 1, y + 1, 3, 1);
    }
  }
  for (let i = 0; i < 14; i++) box(0x6aede1, (frame + 21 * i) % 285, 188 + i % 4, 3, 1);
}
