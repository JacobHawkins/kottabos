import { GUST_COOLDOWN_MS } from '../shared/fuse.js';
import { coopControls } from './coop-controls.js';
import { MIRRORS, heistAction, onDock, sheltered } from '../shared/heist.js';
import { BOAT_NAMES, GHOST_LOCK_MS } from '../shared/ferry.js';
import { stackStatus } from '../shared/stack.js';
import { echoStatus } from '../shared/echo.js';
import { diveStatus } from '../shared/dive.js';
import { patchStatus } from '../shared/patch.js';
import { safariStatus } from '../shared/safari.js';
import { ghostTeams } from '../shared/ghosts.js';
import { DOUGH, BUN, SWITCH_RADIUS, within } from '../shared/coop.js';

function teamStatus(state, me) {
  const { done, goal, heldMs, ready } = state.team;
  const unit = { switches: 'circuits', bakery: 'served', meteors: 'waves' }[state.gameId];
  const progress = `${done}/${goal} ${unit} · `;
  if (!me?.participating) return progress + 'Spectating';
  if (state.gameId === 'switches') {
    if (heldMs > 0) return progress + 'Hold together!';
    const pad = state.entities.find(p => within(p, me, SWITCH_RADIUS));
    if (pad && pad.owner !== me.id) return progress + 'Shared pad! Find an empty one';
    const empty = state.entities.filter(p => !p.owner).length;
    return progress + (pad ? `Stay here · ${empty} open` : 'Stand on a gold switch');
  }
  if (state.gameId === 'bakery') {
    const action = me.haul === DOUGH ? 'Dough → Oven' : me.haul === BUN ? 'Bun → Counter'
      : ready ? 'Take a bun or dough' : 'Get dough on the left';
    return progress + action + ` · ${ready} ready`;
  }
  return progress + (state.gameStage === 'clear' ? 'Wave clear! Spread out' : 'Block the incoming meteors!');
}

function ghostStatus(state, me) {
  const { caught, total, required, lastEscapeMs } = state.ghosts;
  const count = `${caught}/${total} caught · `;
  if (!me?.participating) return count + 'Spectating';
  if (Object.values(state.players).filter(p => p.connected && p.participating).length < 2) {
    return count + 'A teammate needs to reconnect';
  }
  if (lastEscapeMs >= 0 && state.roundElapsedMs - lastEscapeMs < 1250) return count + 'Ghost escaped! Find it again';
  const teams = ghostTeams(state);
  const mine = teams.find(t => t.catcher === me || t.lights.includes(me));
  if (mine?.catcher) return count + (mine.catcher === me ? 'Trapping! Stay in the ring' : 'Keep your light on the ghost!');
  if (state.gameStage === 'royal' && (!mine || mine.lights.length < required)) {
    return count + `Crowned ghost · Gather ${required} players`;
  }
  if (mine) return count + (mine.lights.length < required ? 'Frozen! A friend can trap it' : 'Step into the ring');
  return count + (teams.some(t => t.frozen && !t.catcher) ? 'Enter a lit ring to trap a ghost' : 'Move near a ghost to freeze it');
}

export function fuseStatus(state, me, gamepad) {
  if (!me?.participating) return 'Spectating';
  if (me.alive) {
    const role = state.carrierId === me.id ? 'You have the fuse! Tag someone' : 'Dodge the carrier';
    return role + ' · ' + me.hearts + (me.hearts === 1 ? ' heart' : ' hearts');
  }
  const wait = me.actionAtMs + GUST_COOLDOWN_MS - state.roundElapsedMs;
  if (wait > 0) return 'Gust in ' + (Math.ceil(wait / 100) / 10).toFixed(1) + 's';
  if (state.entities.some(e => e.kind === 'gust')) return 'Gust in play · Wait for the arrows to clear';
  return gamepad ? 'Aim with the stick · Hold A, drag and release' : 'Drag across the board to send a gust';
}

function heistStatus(state, me) {
  if (!me?.participating) return 'Spectating';
  const bank = 'Banked ' + me.fieldScore;
  if (!me.alive) {
    const mine = state.entities.find(m => m.kind === 'mirror' && m.owner === me.id && m.due > state.roundElapsedMs);
    const ready = MIRRORS.some((_, i) => heistAction(state, me, i));
    const cue = ready ? 'Turn a mirror' : mine ? 'Reflection in ' + Math.ceil((mine.due - state.roundElapsedMs) / 1000) + 's'
      : 'Mirrors locked';
    return 'Out · ' + bank + ' · ' + cue;
  }
  const cue = state.roundElapsedMs - me.hitAtMs < 900 ? 'Caught!'
    : onDock(me) ? 'Safe on dock' : sheltered(me) ? 'In shadow'
      : state.entities.some(e => e.kind === 'ruby' && !e.owner && e.due <= state.roundElapsedMs) ? 'Ruby +5'
        : me.haul ? 'Bank below ↓' : 'Collect gems';
  return bank + ' · Haul ' + me.haul + ' · ' + me.hearts + '♥ · ' + cue;
}

export function ferryStatus(state, me, choice) {
  if (state.gameStage === 'reveal') return BOAT_NAMES[state.sunkBoat] + ' sinks! Passengers lose one heart.';
  if (!me?.participating) return 'Spectating · Join the next round';
  const left = state.stageEndsMs - state.roundElapsedMs;
  const seconds = ms => Math.max(0, Math.ceil(ms / 100) / 10).toFixed(1) + 's';
  if (!me.alive) {
    if (left <= GHOST_LOCK_MS) return 'Ghosts locked · Bell in ' + seconds(left);
    return (me.ferryBoat < 0 ? 'Place a ghost' : 'Ghost on ' + BOAT_NAMES[me.ferryBoat]) +
      ' · Locks in ' + seconds(left - GHOST_LOCK_MS);
  }
  const wave = state.waveFromRight ? 'Ties from right' : 'Ties from left';
  const lives = me.hearts + (me.hearts === 1 ? ' heart' : ' hearts');
  return [choice == null ? 'Pick a boat' : 'Pick saved', lives, wave].join(' · ');
}

export function fieldStatus(state, me, session, gamepad) {
  if (coopControls[state.gameId]) return coopControls[state.gameId].status(state, me, gamepad, session.privateClue);
  if (state.gameId === 'ghosts') return ghostStatus(state, me);
  if (['switches', 'bakery', 'meteors'].includes(state.gameId)) return teamStatus(state, me);
  if (!me?.participating) return 'Spectating';
  if (state.gameId === 'fuse') return fuseStatus(state, me, gamepad);
  if (state.gameId === 'ferry') return ferryStatus(state, me, session.ferryChoice);
  if (state.gameId === 'heist') return heistStatus(state, me);
  if (state.gameId === 'stack') return stackStatus(state, me);
  if (state.gameId === 'echo') return echoStatus(state, me, session.echoAnswer);
  if (state.gameId === 'dive') return diveStatus(state, me);
  if (state.gameId === 'patch') return patchStatus(state, me);
  if (state.gameId === 'safari') return safariStatus(state, me);
  if (state.gameId === 'maze') {
    if (me.finishedAtMs >= 0) return `Finished in ${(me.finishedAtMs / 1000).toFixed(2)}s`;
    if (!me.alive) return `Gave up · Best ${me.distance}%`;
    if (me.stunnedUntilMs > state.roundElapsedMs) return 'Fell! Returning to the bridge…';
    return `Best progress ${me.distance}% · Follow the bridges to the flag`;
  }
  const lead = Math.max(0, ...Object.values(state.players).filter(p => p.participating).map(p => p.fieldScore));
  const score = state.gameId === 'territory' ? `Your tiles ${me.fieldScore}` : `Your bites ${me.fieldScore} pts`;
  if (me.stunnedUntilMs > state.roundElapsedMs) return score + ' · Stunned!';
  if (me.immuneUntilMs > state.roundElapsedMs) return score + ' · Shielded';
  return score + ' · Leader ' + lead + (state.gameId === 'bites' ? ' · Crumb 1 / Berry 3 / Firefly 7' : '');
}
