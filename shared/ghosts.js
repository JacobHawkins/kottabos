export const FLASH_RANGE = 150;
export const TRAP_RANGE = 54;
export const GHOST_ROUND_MS = 30_000;
export const OPENING_ESCAPE_MS = 9_000;
export const WISP_ESCAPE_MS = 5_000;
export const ROYAL_ESCAPE_MS = 6_000;
export const ESCAPE_WARNING_MS = 2_500;
export const TRAP_MS = 850;
export const ROYAL_TRAP_MS = 1500;

// The server and the manor view derive the same beams from player positions.
// One adventurer can only work on one ghost, even where their ranges overlap.
export function ghostTeams(state, players = state.players.values?.() ?? Object.values(state.players)) {
  const teams = Array.from(state.entities, ghost => ({
    ghost, lights: [], catcher: null, required: state.ghosts.required, frozen: false,
  }));
  for (const player of players) {
    if (!player.participating || !player.alive || !player.connected) continue;
    let nearest, range = FLASH_RANGE;
    for (const team of teams) {
      const distance = Math.hypot(player.x - team.ghost.x, player.y - team.ghost.y);
      if (distance > range || (nearest && distance === range)) continue;
      nearest = team;
      range = distance;
    }
    nearest?.lights.push(player);
  }

  for (const team of teams) {
    const { ghost, lights, required } = team;
    team.frozen = lights.length >= required - 1;
    if (lights.length < required) continue;
    // Only hand someone the trap if enough teammates remain on lights.
    let range = TRAP_RANGE;
    for (const player of lights) {
      const distance = Math.hypot(player.x - ghost.x, player.y - ghost.y);
      if (distance > range || (team.catcher && distance === range && player.id > team.catcher.id)) continue;
      team.catcher = player;
      range = distance;
    }
    if (team.catcher) lights.splice(lights.indexOf(team.catcher), 1);
  }
  return teams;
}
