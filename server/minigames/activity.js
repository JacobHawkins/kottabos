// Only the server's round object holds these totals. A canceled or abandoned
// round can be discarded without touching the session or any schema.
export function credit(round, id, event) {
  round.activity ??= new Map();
  if (!round.activity.has(id)) round.activity.set(id, {});
  const counts = round.activity.get(id);
  counts[event] = (counts[event] ?? 0) + 1;
}

// Steering is evidence for survival, never an award by itself. Ignore
// automatic motion such as a rock impulse carrying an idle character.
export function noteSteering(round, player, input, next) {
  if (!(input?.x || input?.y) || (player.x === next.x && player.y === next.y)) return false;
  round.steered ??= new Set();
  round.steered.add(player.id);
  return true;
}
