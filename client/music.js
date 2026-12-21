function track(label, filename) {
  return { label, url: new URL(`./assets/${filename}.mp3`, import.meta.url).href };
}

const TRACKS = {
  water: track('DK Water', 'DK-Water'),
  racing: track('DK Racing', 'DK-Racing'),
  castle: track('Mario Castle', 'Mario-Castle'),
  'mario-docks': track('Mario Docks', 'Mario-Docks'),
  'mario-select': track('Mario Select', 'Mario-Select'),
  'zelda-sheik': track('Zelda Sheik', 'zelda-sheik'),
  'zelda-deku': track('Zelda Deku', 'zelda-deku'),
  'banjo-peak': track('Banjo Peak', 'banjo-peak'),
  'banjo-bridge': track('Banjo Bridge', 'banjo-bridge'),
  'starfox-select': track('Star Fox Select', 'starfox-select'),
  'dk-walrus': track('DK Walrus', 'dk-walrus'),
  'smash-yoshi': track('Smash Yoshi', 'smash-yoshi'),
  goldeneye: track('GoldenEye', 'goldeneye'),
};
const playlist = Object.keys(TRACKS);
const BRINK_THEME = new URL('./assets/pixel/brink.wav', import.meta.url).href;
const SONG_COOKIE = 'kottabos.song';

export function setupMusic(audio, mute, slider, status, select) {
  const key = 'kottabos.music';
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* Optional preference. */ }
  let muted = settings.muted === true;
  let volume = Number.isFinite(settings.volume) ? Math.max(0, Math.min(1, settings.volume)) : .35;
  let song = 'water';
  try {
    const saved = document.cookie.split(';').map(c => c.trim()).find(c => c.startsWith(`${SONG_COOKIE}=`))?.split('=')[1];
    if (Object.hasOwn(TRACKS, saved)) song = saved;
  } catch { /* Optional preference. */ }
  select.replaceChildren(...playlist.map(id => new Option(TRACKS[id].label, id)));
  select.value = song;
  let track = '', active = false, round = 0, generation = 0;
  let context, gain;
  const theme = new Option('Last Light · Brink', 'brink');
  let useTheme = false;
  let phase, gateOpen, lastSpring;
  audio.loop = true;
  function apply() {
    mute.setAttribute('aria-pressed', String(muted));
    mute.textContent = muted ? 'Unmute music' : 'Mute music';
    slider.value = Math.round(volume * 100);
    audio.muted = muted;
    if (gain) gain.gain.value = muted || !active || document.hidden ? 0 : volume;
    else audio.volume = volume;
  }
  function save() {
    apply();
    try { localStorage.setItem(key, JSON.stringify({ muted, volume })); } catch { /* Optional preference. */ }
  }
  function play() {
    if (!track || muted || !active || document.hidden) return;
    const request = generation;
    audio.play().then(() => {
      if (!active || muted || document.hidden) audio.pause();
      if (request === generation) status.textContent = '';
    }).catch(() => {
      if (request === generation && track && !muted && audio.paused) status.textContent = 'Tap to play music';
    });
  }
  function activate() {
    if (!active || muted) return;
    // Gain supports volume on mobile browsers that delegate media volume to the device.
    try {
      if (!context && window.AudioContext) {
        context = new window.AudioContext();
        gain = context.createGain();
        context.createMediaElementSource(audio).connect(gain).connect(context.destination);
        audio.volume = 1;
        apply();
      }
      if (context?.state === 'suspended') context.resume().catch(() => {});
    } catch { /* Fall back to media-element volume when audio graphs are unavailable. */ }
    if (audio.paused) play();
  }
  function update() {
    const current = useTheme ? theme.value : playlist[(playlist.indexOf(song) + round) % playlist.length];
    select.value = current;
    const next = !active ? '' : useTheme ? BRINK_THEME : TRACKS[current].url;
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
    useTheme = select.value === theme.value;
    if (useTheme) { update(); return; }
    if (!Object.hasOwn(TRACKS, select.value)) return;
    song = playlist[(playlist.indexOf(select.value) - round % playlist.length + playlist.length) % playlist.length];
    try {
      document.cookie = `${SONG_COOKIE}=${song}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    } catch { /* Optional preference. */ }
    update();
  });
  // Short two- and three-note cues share the existing user-controlled gain.
  function chime(notes) {
    if (!gain || context.state !== 'running' || document.hidden || muted) return;
    notes.forEach((hz, i) => {
      const tone = context.createOscillator();
      const envelope = context.createGain();
      const start = context.currentTime + .075 * i;
      tone.type = 'triangle';
      tone.frequency.value = hz;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(.19, start + .006);
      envelope.gain.exponentialRampToValueAtTime(.001, start + .25);
      tone.connect(envelope).connect(gain);
      tone.start(start);
      tone.stop(start + .26);
    });
  }
  apply();
  return function setRound(state, playerId) {
    if (active !== Boolean(state)) {
      active = Boolean(state);
      apply();
    }
    // Brink's score is contextual. A manual selection overrides it and the
    // usual playlist keeps its place for the next round.
    const brink = state?.gameId === 'brink' && ['intro', 'countdown', 'playing', 'results'].includes(state.phase);
    if (brink !== theme.isConnected) {
      useTheme = brink;
      if (brink) select.add(theme);
      else theme.remove();
    }
    const spring = state?.players[playerId]?.jumpedAtMs;
    if (phase === 'lobby' && state?.phase === 'lobby') {
      if (state.gateOpen && !gateOpen) chime([523, 659, 784]);
      if (spring >= 0 && spring !== lastSpring) chime([392, 784]);
    }
    if (phase === 'playing' && state?.phase === 'results' && state.winnerIds.includes(playerId)) {
      chime([659, 784, 1047]);
    }
    phase = state?.phase;
    gateOpen = state?.gateOpen;
    lastSpring = spring;
    round = state?.round || 0;
    update();
  };
}
