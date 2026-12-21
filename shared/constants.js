// These rates are intentional: authoritative simulation at 30 Hz, snapshots at 20 Hz.
export const SIMULATION_HZ = 30;
export const STEP_MS = 1000 / SIMULATION_HZ;
export const PATCH_HZ = 20;
export const INPUT_QUEUE_LIMIT = 6;
// The party limit is shared by every minigame, admission checks and the UI.
export const MAX_PLAYERS = 12;

export const ARENA = Object.freeze({
  columns: 16,
  rows: 10,
  tileSize: 64,
  width: 1024,
  height: 640,
});

export const PLAYER_SPEED = 150;
export const PLAYER_RADIUS = 12;
export const PLAYER_COLORS = Object.freeze([
  '#67e8f9', '#fbbf24', '#fb7185', '#c4b5fd',
  '#a3e635', '#34d399', '#fb923c', '#60a5fa',
  '#e879f9', '#f1f5f9', '#2dd4bf', '#f87171',
  '#a7c4a0', '#c99c79', '#ed99bc', '#94adce',
]);
export const TILE_SAFE = 0;
export const TILE_WARNING = 1;
export const TILE_GONE = 2;
export const TILE_WARNING_MS = 1_800;
