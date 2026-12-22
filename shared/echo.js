export const FRUITS = ['Apple', 'Pear', 'Plum', 'Cherry'];
export const VERSES = 8;

export function echoOptions(state, me) {
  if (state?.gameId !== 'echo' || !state.echo || !me?.participating) return [];
  return me.alive || state.gameStage === 'reveal' && me.id === state.echo.keeperId ? FRUITS : [];
}

export function echoAction(state, me, index, answer = []) {
  if (state?.gameId !== 'echo' || !state.echo || state.phase !== 'playing' || !me?.participating || !me.connected ||
      state.roundElapsedMs >= state.stageEndsMs || !Number.isInteger(index) || index < 0 || index >= FRUITS.length) return null;
  const action = { round: state.round, verse: state.echo.verse, index };
  if (me.alive && state.gameStage === 'recall' && answer.length < state.echo.length) {
    return { ...action, action: 'echo', position: answer.length };
  }
  if (!me.alive && state.gameStage === 'reveal' && me.id === state.echo.keeperId && !state.echo.ghostPlaced) {
    return { ...action, action: 'ghost' };
  }
  return null;
}

export function echoStatus(state, me, answer = []) {
  if (!state?.echo || !me?.participating) return 'Spectating · Join the next round';
  if (me.id === state.echo.keeperId) return state.echo.ghostPlaced ? 'Ghost ready for the next verse' : 'Your turn · Pick a ghost fruit';
  const verse = 'Verse ' + state.echo.verse + '/' + VERSES;
  if (!me.alive && me.dingAtMs < 0) return verse + ' · Waiting for a ghost turn';
  if (state.gameStage === 'listen') return verse + ' · Watch ' + state.echo.length + ' fruits · Skip ghosts';
  if (state.gameStage === 'recall') {
    const progress = answer.length + '/' + state.echo.length;
    return (answer.length === state.echo.length ? 'Saved' : 'Repeat') + ' · ' + progress + ' · ' + me.hearts + ' ♥';
  }
  return me.dingAtMs < 0 ? 'Perfect! · ' + me.hearts + ' ♥' : me.echoCorrect + '/' + state.echo.length + ' correct · Lost one heart';
}

export function echoCue(state, now = state?.roundElapsedMs) {
  if (state?.gameId !== 'echo' || !state.echo || state.phase !== 'playing' || state.gameStage !== 'listen' ||
      state.echo.note < 0 || now >= state.echo.noteEndsMs) return null;
  return { index: state.echo.note, ghost: state.echo.ghost, id: [state.round, state.echo.verse, state.echo.beat].join('-') };
}

// Coordinates exclude the game canvas padding. Give each crown and its
// numbered trunk one continuous finger-sized target.
export function echoTarget(state, x, y) {
  const width = state?.columns * state?.cellSize;
  if (state?.gameId !== 'echo' || !Number.isFinite(width) || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < 0 || x >= width || y < 78 || y > 394) return null;
  return Math.floor(x * FRUITS.length / width);
}
