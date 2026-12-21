// Last Light • 120 BPM • eight bars. Run node art/music/brink.js to render.
import { writeFileSync } from 'node:fs';

const rate = 16000;
const bar = rate * 2;
// Bass root, upper arpeggio, melody. Each lead note takes one eighth.
const score = [
  [38, [62, 65, 69, 74], [74, 0, 69, 72, 74, 76, 77, 0]],
  [34, [58, 62, 65, 69], [77, 74, 72, 0, 69, 0, 65, 69]],
  [36, [60, 64, 67, 72], [72, 0, 76, 79, 81, 79, 76, 72]],
  [33, [57, 61, 64, 69], [73, 76, 69, 0, 0, 69, 73, 76]],
  [38, [62, 65, 69, 74], [77, 0, 81, 84, 86, 84, 81, 77]],
  [41, [60, 65, 69, 72], [79, 81, 77, 0, 76, 77, 72, 0]],
  [31, [55, 58, 62, 65], [70, 0, 74, 77, 79, 77, 74, 70]],
  [33, [57, 61, 64, 69], [69, 0, 73, 76, 81, 76, 73, 69]],
];

const mix = new Float32Array(score.length * bar);
const triangle = cycle => 1 - 4 * Math.abs((cycle % 1) - .5);
const pulse = cycle => cycle % 1 < .25 ? 1 : -1 / 3;
function play(start, duration, key, voice, gain) {
  if (!key) return;
  const frequency = 440 * 2 ** ((key - 69) / 12);
  const length = duration * rate;
  for (let i = 0; i < length; i++) {
    const envelope = Math.min(1, i / 70) * (1 - i / length);
    mix[(start + i) % mix.length] += gain * voice(i * frequency / rate) * envelope;
  }
}

score.forEach(([base, chord, lead], index) => {
  for (let step = 0; step < 16; step++) {
    const at = index * bar + step * bar / 16;
    play(at, .13, chord[step % 4], triangle, .15);
    if (step % 2) continue;
    play(at, .23, base + [0, 12, 7, 12][step / 2 % 4], triangle, .29);
    play(at, .26, lead[step / 2], pulse, .19);
    play(at + bar * 3 / 16, .15, lead[step / 2], pulse, .06);
    if (step % 8 === 0) play(at, .13, 36, cycle => Math.sin(6 * cycle - 3 * Math.exp(-cycle)), .32);
    if (step % 8 === 4) play(at, .10, 71, cycle => pulse(cycle) * pulse(cycle * 3.81), .16);
  }
});

// Unsigned 8-bit mono PCM. No encoder or third-party samples required.
const wave = Buffer.alloc(44 + mix.length);
wave.write('RIFF');
wave.writeUInt32LE(wave.length - 8, 4);
wave.write('WAVEfmt ', 8);
wave.writeUInt32LE(16, 16);
wave.writeUInt16LE(1, 20);
wave.writeUInt16LE(1, 22);
wave.writeUInt32LE(rate, 24);
wave.writeUInt32LE(rate, 28);
wave.writeUInt16LE(1, 32);
wave.writeUInt16LE(8, 34);
wave.write('data', 36);
wave.writeUInt32LE(mix.length, 40);
mix.forEach((volume, i) => { wave[44 + i] = Math.round(128 + 127 * Math.max(-1, Math.min(1, volume))); });
writeFileSync(new URL('../../client/assets/pixel/brink.wav', import.meta.url), wave);
