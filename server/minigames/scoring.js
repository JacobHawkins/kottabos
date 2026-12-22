// Each game supplies one comparable value per participant. Equal values share
// the same award, including a tie at the bottom. Only the room applies points.
export function rankedOutcome(state, round, metricsByPlayer, { reason = 'ranked', noWinnerText } = {}) {
  if (round.outcome) return round.outcome;
  const ids = round.participantIds.filter(id => state.players.has(id));
  const value = id => metricsByPlayer[id].value;
  const pointsByPlayer = Object.fromEntries(ids.map(id => [
    id, 1 + ids.filter(other => value(other) < value(id)).length,
  ]));
  const high = Math.max(...ids.map(value));
  const winnerIds = noWinnerText ? [] : ids.filter(id => value(id) === high);
  let resultText = noWinnerText || 'Round ended. No points awarded.';
  if (winnerIds.length) {
    const tied = winnerIds.length > 1;
    const names = winnerIds.length > 3 ? winnerIds.length + ' players'
      : winnerIds.map(id => state.players.get(id).name).join(' & ');
    const points = pointsByPlayer[winnerIds[0]];
    const label = reason === 'ranked' ? metricsByPlayer[winnerIds[0]].label + ' · ' : '';
    resultText = names + (tied ? ' tie! ' : ' wins! ') + label + '+' + points
      + (points === 1 ? ' point' : ' points') + (tied ? ' each' : '');
  }
  round.outcome = { metricsByPlayer, winnerIds, pointsByPlayer, reason, resultText };
  return round.outcome;
}
