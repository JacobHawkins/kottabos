import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import test from 'node:test';
import { setupMusic } from '../client/music.js';
import { GAME_CHOICES } from '../shared/party.js';

function browser(t) {
  const store = new Map();
  const globals = {
    window: new EventTarget(),
    document: Object.assign(new EventTarget(), { cookie: 'kottabos.song=smash-yoshi' }),
    localStorage: { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) },
    Option: class { constructor(text, value) { Object.assign(this, { text, value }); } },
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  return function openPage() {
    const select = Object.assign(new EventTarget(), { replaceChildren(...items) { this.options = items; } });
    const mute = Object.assign(new EventTarget(), { setAttribute() {} });
    const audio = {
      starts: 0,
      async play() { this.starts++; this.paused = false; },
      pause() { this.paused = true; },
      removeAttribute(key) { delete this[key]; },
      load() {},
    };
    const music = setupMusic(audio, mute, new EventTarget(), {}, select);
    return {
      audio, select, music, mute,
      show: (phase, gameId, sessionRound = 1) => music.setRound(phase ? {
        phase, gameId, sessionRound, round: 10 + sessionRound, players: {}, winnerIds: [],
      } : null, 'me'),
      choose(value) { select.value = value; select.dispatchEvent(new Event('change')); },
    };
  };
}

test('Echo plays a single note per beat, gives ghosts a soft echo and respects mute', t => {
  const openPage = browser(t);
  const sounds = [], levels = [];
  const node = () => ({ connect: other => other });
  window.AudioContext = class {
    state = 'running';
    currentTime = 1;
    destination = {};
    createMediaElementSource() { return node(); }
    createGain() {
      return { ...node(), gain: { setValueAtTime() {}, setTargetAtTime(v) { levels.push(v); },
        linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } };
    }
    createOscillator() {
      return { ...node(), frequency: {}, start() { sounds.push(this.frequency.value); }, stop() {} };
    }
  };
  const { show, music, mute } = openPage();
  show('intro', 'echo');
  window.dispatchEvent(new Event('click'));
  const cue = (beat, note, ghost = false) => music.setRound({
    gameId: 'echo', phase: 'playing', round: 3, gameStage: 'listen', players: {}, roundElapsedMs: 500,
    echo: { verse: 1, beat, note, noteEndsMs: 900, ghost },
  });
  cue(1, 0); cue(1, 0); cue(2, 0);
  cue(3, 2, true);
  assert.deepEqual(sounds, [523, 523, 392, 392]);
  music.playFruit(1);
  mute.dispatchEvent(new Event('click'));
  cue(4, 3);
  music.playFruit(2);
  assert.deepEqual(sounds, [523, 523, 392, 392, 659]);
  show('intro', 'dive');
  assert.deepEqual(levels, [.18, 1]);
});

test('each game loops uninterrupted through results, voting and waiting until another game starts', t => {
  const { audio, select, show } = browser(t)();
  const tracks = {
    platform: 'ghost-fighter', rope: 'Mario-Castle', windup: 'full-metal', runner: 'banjo-peak',
    pattern: 'zelda-deku', rocket: 'dragon-ball-z', maze: 'DK-Racing', territory: 'hunter-x-hunter',
    bites: 'dk-walrus', brink: 'smash-yoshi',
    fuse: 'DK-Racing', ferry: 'dk-walrus', heist: 'zelda-deku',
    stack: 'banjo-peak', echo: 'smash-yoshi',
    dive: 'dk-walrus', patch: 'Mario-Castle', safari: 'hunter-x-hunter',
    ghosts: 'ghost-fighter', switches: 'DK-Racing', bakery: 'banjo-peak', meteors: 'brink.wav',
    moving: 'smash-yoshi', critters: 'zelda-deku', pantry: 'Mario-Castle', railway: 'DK-Racing',
    knight: 'full-metal', gap: 'dragon-ball-z', flock: 'banjo-peak', sender: 'hunter-x-hunter',
  };
  assert.equal(audio.loop, true);
  for (const game of GAME_CHOICES) {
    const starts = audio.starts;
    for (const phase of ['intro', 'countdown', 'playing', 'playing', 'results', 'gameVote', 'waiting']) {
      show(phase, game, 5);
      assert.ok(audio.src.endsWith('/' + tracks[game] + (game === 'meteors' ? '' : '.mp3')), game);
      assert.equal(audio.starts, starts + 1, game + ' keeps playing across state updates');
      assert.equal(select.value, 'auto');
    }
    assert.ok(statSync(new URL(audio.src)).size > 0);
    show('intro', game, 6);
    assert.equal(audio.starts, starts + 1);
  }
  const starts = audio.starts;
  for (const phase of ['lobby', 'gameVote', 'waiting']) {
    show(phase, 'platform', 0);
    assert.ok(audio.src.endsWith('/samurai-x.mp3'));
    assert.equal(select.options[0].text, 'Auto · Samurai X Theme');
    assert.equal(audio.starts, starts + 1);
  }
  show(null);
  assert.equal(audio.paused, true);
  assert.equal(audio.src, undefined);
});

test('both leaderboards default to Last Light, including when the host ends a game early', t => {
  const { audio, select, show } = browser(t)();
  show('playing', 'brink');
  show('results', 'brink');
  assert.ok(audio.src.endsWith('/smash-yoshi.mp3'));
  for (const phase of ['leaderboard', 'final']) {
    show(phase, 'brink');
    assert.equal(select.options[0].text, 'Auto · Last Light');
    assert.equal(select.value, 'auto');
    assert.ok(audio.src.endsWith('/brink.wav'));
    assert.equal(audio.loop, true);
    assert.equal(audio.starts, 2, 'the final theme starts only once');
  }
  assert.ok(statSync(new URL(audio.src)).size > 0);
  show('lobby');
  show('playing', 'platform');
  assert.ok(audio.src.endsWith('/ghost-fighter.mp3'));
  show('final', 'platform');
  assert.ok(audio.src.endsWith('/brink.wav'));
  assert.equal(audio.starts, 5);
  show('gameVote', 'platform', 0);
  assert.ok(audio.src.endsWith('/samurai-x.mp3'));
  show('final', 'platform', 0);
  assert.ok(audio.src.endsWith('/brink.wav'));
});

test('rejoining restores separate songs for the first vote, between rounds and the final leaderboard', t => {
  const openPage = browser(t);
  let page = openPage();
  page.show('lobby');
  page.choose('castle');
  page.show('playing', 'rocket');
  page.choose('smash-yoshi');
  page.show('results', 'rocket');
  assert.equal(page.select.value, 'smash-yoshi');
  page.show('final', 'rocket');
  assert.equal(page.select.value, 'auto');
  page.choose('full-metal');
  for (const phase of ['results', 'gameVote', 'waiting']) {
    const recovered = openPage();
    recovered.show(phase, 'rocket', 2);
    assert.equal(recovered.select.value, 'smash-yoshi');
    assert.ok(recovered.audio.src.endsWith('/smash-yoshi.mp3'));
  }
  page = openPage();
  page.show('final');
  assert.equal(page.select.value, 'full-metal');
  assert.ok(page.audio.src.endsWith('/full-metal.mp3'));
  page.choose('auto');
  assert.ok(page.audio.src.endsWith('/brink.wav'));
  page = openPage();
  page.show('final');
  assert.equal(page.select.value, 'auto');
  page.show('gameVote', 'platform', 0);
  assert.equal(page.select.value, 'castle');
  page.show('playing', 'rocket');
  assert.equal(page.select.value, 'smash-yoshi');
});

test('games sharing a song keep independent overrides across rejoin', t => {
  const openPage = browser(t);
  const page = openPage();
  for (const [game, original] of [['fuse', 'maze'], ['ferry', 'bites'], ['heist', 'pattern'],
    ['stack', 'runner'], ['echo', 'brink'], ['dive', 'bites'],
    ['patch', 'rope'], ['safari', 'territory'], ['ghosts', 'platform']]) {
    page.show('intro', game);
    const song = page.audio.src;
    page.choose('castle');
    const recovered = openPage();
    recovered.show('playing', original);
    assert.equal(recovered.select.value, 'auto');
    assert.equal(recovered.audio.src, song);
    recovered.show('playing', game);
    assert.equal(recovered.select.value, 'castle');
    recovered.choose('auto');
    assert.equal(recovered.audio.src, song);
  }
});

test('manual picks survive rejoining and Auto resets only the current game', t => {
  const openPage = browser(t);
  let page = openPage();
  page.show('lobby');
  page.choose('castle');
  page.show('playing', 'rocket');
  assert.ok(page.audio.src.endsWith('/dragon-ball-z.mp3'));
  page.choose('last-light');
  assert.ok(page.audio.src.endsWith('/brink.wav'));
  page = openPage();
  page.show('playing', 'rocket');
  assert.equal(page.select.value, 'last-light');
  assert.ok(page.audio.src.endsWith('/brink.wav'));
  page.choose('auto');
  assert.ok(page.audio.src.endsWith('/dragon-ball-z.mp3'));
  page = openPage();
  page.show('intro', 'rocket');
  assert.equal(page.select.value, 'auto');
  assert.ok(page.audio.src.endsWith('/dragon-ball-z.mp3'));
  page.show('gameVote', 'platform', 0);
  assert.equal(page.select.value, 'castle');
  assert.ok(page.audio.src.endsWith('/Mario-Castle.mp3'));
});
