import { ALL_CAPS, ALL_STARS, GROVE } from '../shared/lobby.js';
import { echoCue } from '../shared/echo.js';

function track(label, filename) {
  return { label, url: new URL(`./assets/${filename}.mp3`, import.meta.url).href };
}

const TRACKS = {
  'samurai-x': track('Samurai X Theme', 'samurai-x'),
  'ghost-fighter': track('Ghost Fighter', 'ghost-fighter'),
  castle: track('Mario Castle', 'Mario-Castle'),
  'full-metal': track('Full Metal', 'full-metal'),
  'banjo-peak': track('Banjo Peak', 'banjo-peak'),
  'zelda-deku': track('Zelda Deku', 'zelda-deku'),
  'dragon-ball-z': track('Dragon Ball Z', 'dragon-ball-z'),
  racing: track('DK Racing', 'DK-Racing'),
  'hunter-x-hunter': track('Hunter X Hunter', 'hunter-x-hunter'),
  'dk-walrus': track('DK Walrus', 'dk-walrus'),
  'smash-yoshi': track('Smash Yoshi', 'smash-yoshi'),
  'last-light': { label: 'Last Light', url: new URL('./assets/pixel/brink.wav', import.meta.url).href },
};
const DEFAULTS = {
  lobby: 'samurai-x',
  leaderboard: 'last-light',
  platform: 'ghost-fighter',
  rope: 'castle',
  windup: 'full-metal',
  runner: 'banjo-peak',
  pattern: 'zelda-deku',
  rocket: 'dragon-ball-z',
  maze: 'racing',
  territory: 'hunter-x-hunter',
  bites: 'dk-walrus',
  brink: 'smash-yoshi',
  fuse: 'racing',
  ferry: 'dk-walrus',
  heist: 'zelda-deku',
  stack: 'banjo-peak',
  echo: 'smash-yoshi',
  dive: 'dk-walrus',
  patch: 'castle',
  safari: 'hunter-x-hunter',
  ghosts: 'ghost-fighter',
  switches: 'racing',
  bakery: 'banjo-peak',
  meteors: 'last-light',
  moving: 'smash-yoshi',
  critters: 'zelda-deku',
  pantry: 'castle',
  railway: 'racing',
  knight: 'full-metal',
  gap: 'dragon-ball-z',
  flock: 'banjo-peak',
  sender: 'hunter-x-hunter',
};

function musicScene(state) {
  if (!state) return null;
  if (state.phase === 'leaderboard' || state.phase === 'final') return 'leaderboard';
  // The server keeps the previous game ID until the next round starts.
  // Before round one the ID is just a placeholder, even on a fresh connection.
  if (state.phase === 'lobby' || (['gameVote', 'waiting'].includes(state.phase) && !state.sessionRound)) return 'lobby';
  return Object.hasOwn(DEFAULTS, state.gameId) ? state.gameId : 'lobby';
}

export function setupMusic(audio, mute, slider, status, select) {
  const key = 'kottabos.music';
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* Optional preference. */ }
  let muted = settings.muted === true;
  let volume = Number.isFinite(settings.volume) ? Math.max(0, Math.min(1, settings.volume)) : .35;
  const songs = {};
  for (const id of Object.keys(DEFAULTS)) {
    const saved = settings.songs?.[id];
    if (typeof saved === 'string' && Object.hasOwn(TRACKS, saved)) songs[id] = saved;
  }
  const automatic = new Option('Auto', 'auto');
  select.replaceChildren(automatic, ...Object.entries(TRACKS).map(([id, song]) => new Option(song.label, id)));
  let track = '', scene = null, generation = 0;
  let context, gain, backing;
  let lastCue, listening = false;
  let phase, gateOpen, lastSpring, waterfallLit, pianoNotes, litStars, caught;
  let starPortal, litCaps, windUntil, lives;
  audio.loop = true;
  function apply() {
    mute.setAttribute('aria-pressed', String(muted));
    mute.textContent = muted ? 'Unmute music' : 'Mute music';
    slider.value = Math.round(volume * 100);
    audio.muted = muted;
    if (gain) gain.gain.value = muted || !scene || document.hidden ? 0 : volume;
    else audio.volume = volume;
  }
  function save() {
    apply();
    try { localStorage.setItem(key, JSON.stringify({ muted, volume, songs })); } catch { /* Optional preference. */ }
  }
  function play() {
    if (!track || muted || !scene || document.hidden) return;
    const request = generation;
    audio.play().then(() => {
      if (!scene || muted || document.hidden) audio.pause();
      if (request === generation) status.textContent = '';
    }).catch(() => {
      if (request === generation && track && !muted && audio.paused) status.textContent = 'Tap to play music';
    });
  }
  function activate() {
    if (!scene || muted) return;
    // Gain supports volume on mobile browsers that delegate media volume to the device.
    try {
      if (!context && window.AudioContext) {
        context = new window.AudioContext();
        gain = context.createGain();
        backing = context.createGain();
        backing.gain.value = listening ? .18 : 1;
        context.createMediaElementSource(audio).connect(backing).connect(gain).connect(context.destination);
        audio.volume = 1;
        apply();
      }
      if (context?.state === 'suspended') context.resume().catch(() => {});
    } catch { /* Fall back to media-element volume when audio graphs are unavailable. */ }
    if (audio.paused) play();
  }
  function update() {
    const assigned = TRACKS[DEFAULTS[scene]];
    automatic.text = assigned ? `Auto · ${assigned.label}` : 'Auto';
    select.value = songs[scene] || 'auto';
    const next = scene ? (TRACKS[songs[scene]] || assigned).url : '';
    if (next === track) return;
    generation++;
    track = next;
    audio.pause();
    status.textContent = '';
    if (track) { audio.src = track; play(); }
    else { audio.removeAttribute('src'); audio.load(); }
  }
  window.addEventListener('click', activate);
  window.addEventListener('keydown', activate);
  document.addEventListener('visibilitychange', () => { apply(); if (document.hidden) audio.pause(); else play(); });
  window.addEventListener('pagehide', () => audio.pause());
  mute.addEventListener('click', () => {
    muted = !muted;
    save();
    if (muted) { audio.pause(); status.textContent = ''; }
    else activate();
  });
  slider.addEventListener('input', () => { volume = Number(slider.value) / 100; save(); });
  select.addEventListener('change', () => {
    if (!scene) return;
    if (select.value === 'auto') delete songs[scene];
    else if (Object.hasOwn(TRACKS, select.value)) songs[scene] = select.value;
    else return;
    save();
    update();
  });
  // Sound cues share the player's volume and mute settings.
  function chime(notes, level = .19) {
    if (!gain || context.state !== 'running' || document.hidden || muted) return;
    notes.forEach((hz, i) => {
      const tone = context.createOscillator();
      const envelope = context.createGain();
      const start = context.currentTime + .075 * i;
      tone.type = 'triangle';
      tone.frequency.value = hz;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(level, start + .006);
      envelope.gain.exponentialRampToValueAtTime(.001, start + .25);
      tone.connect(envelope).connect(gain);
      tone.start(start);
      tone.stop(start + .26);
    });
  }
  function playFruit(index, ghost = false) {
    const hz = [523, 659, 784, 1047][index];
    if (hz) chime(ghost ? [hz / 2, hz / 2] : [hz], ghost ? .09 : .24);
  }
  apply();
  function setRound(state, playerId) {
    const next = musicScene(state);
    if (scene !== next) {
      scene = next;
      apply();
      update();
    }
    const quiet = next === 'echo' && state.phase === 'playing' && state.gameStage !== 'reveal';
    if (listening !== quiet) {
      listening = quiet;
      if (backing) backing.gain.setTargetAtTime(quiet ? .18 : 1, context.currentTime, .05);
    }
    const cue = echoCue(state);
    if (cue && cue.id !== lastCue) {
      playFruit(cue.index, cue.ghost);
      lastCue = cue.id;
    }
    if (!quiet) lastCue = null;
    const hunt = next === 'ghosts' && (state.phase === 'playing' || state.phase === 'results') ? state.ghosts : null;
    if (hunt?.lives < lives) chime([440, 330, 220]);
    else if (hunt?.caught > caught && state.phase === 'playing') {
      chime(hunt.caught === hunt.total - 1 ? [392, 494, 587, 784] : [784, 1047]);
    }
    caught = hunt?.caught;
    lives = hunt?.lives;
    const spring = state?.players[playerId]?.jumpedAtMs;
    const gust = state?.players[playerId]?.windUntilMs;
    if (phase === 'lobby' && state?.phase === 'lobby') {
      if (state.gateOpen && !gateOpen) chime([523, 659, 784]);
      if (spring >= 0 && spring !== lastSpring) chime([392, 784]);
      if (state.waterfallLit && !waterfallLit) chime([523, 784, 1047, 1319]);
      if (state.litStars !== litStars && state.litStars) {
        chime(state.litStars === ALL_STARS ? [659, 784, 988, 1319, 1568] : [988, 1319]);
      }
      if (state.starPortal && state.starPortal !== starPortal) {
        chime(state.starPortal === GROVE ? [659, 784, 988, 1319] : [784, 659, 523]);
      }
      if (state.litCaps & ~litCaps) {
        chime(state.litCaps === ALL_CAPS ? [587, 740, 880, 1175, 1480] : [740, 880]);
      }
      if (gust > windUntil) chime([494, 988]);
      // Only strike newly occupied notes. Friends can hold a chord together.
      const pressed = state.pianoNotes & ~pianoNotes;
      if (pressed) [262, 294, 330, 349, 392, 440, 494, 523].forEach((hz, i) => {
        if (pressed & (1 << i)) chime([hz]);
      });
    }
    if (phase === 'playing' && state?.phase === 'results' && state.winnerIds.includes(playerId)) {
      chime([659, 784, 1047]);
    }
    phase = state?.phase;
    gateOpen = state?.gateOpen;
    waterfallLit = state?.waterfallLit;
    pianoNotes = state?.pianoNotes;
    litStars = state?.litStars;
    starPortal = state?.starPortal;
    litCaps = state?.litCaps;
    windUntil = gust;
    lastSpring = spring;
  }
  return { setRound, playFruit, playJumpCue: () => chime([880]) };
}
