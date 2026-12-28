export const SWITCH_RADIUS = 40;
export const HOLD_MS = 850;
export const CIRCUITS = 7;
export const SOCKETS = Array.from({ length: 20 }, (_, i) => ({
  x: 64 + i % 5 * 112, y: 48 + Math.floor(i / 5) * 96,
}));

export const STATION_RADIUS = 40;
export const STATIONS = [
  { kind: 'pantry', x: 60, y: 192 }, { kind: 'oven', x: 222, y: 192 },
  { kind: 'rack', x: 354, y: 192 }, { kind: 'counter', x: 516, y: 192 },
];
export const BAKE_MS = 1500;
export const DOUGH = 1;
export const BUN = 2;

export const CRYSTAL = { x: 288, y: 192 };
export const CORE_RADIUS = 60;
export const SHIELD_RADIUS = 36;
export const WAVES = 9;
export const WAVE_MS = 3300;

export function within(a, b, radius) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= radius ** 2;
}
