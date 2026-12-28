import { TRAITS, clues, station, traits } from '../shared/critters.js';
import { fieldSurface, scatter, sceneryFrame } from './field-surface.js';
import { INK, CREAM, GOLD, canopy } from './landscape.js';

const MINT = '#89ffd6';
function hat(p, x, y, kind) {
  const { box, oval } = p;
  if (kind === 2) {
    p.stamp(['k...k...k','ky.kyk.yk','kykyyykyk','kyyyyyyyk','koyyryyok','koyyyyyok','kkkkkkkkk'],
      { k: INK, y: GOLD, o: '#cc662c', r: '#e81e44' }, x - 9, y - 8, 2);
    return;
  }
  const dark = kind ? '#43348c' : '#972842', light = kind ? '#4093f3' : '#ff4341';
  const top = y - (kind ? 7 : 3);
  box(INK, x - 8, top - 1, 17, y - top + 6);
  box(light, x - 7, top, 15, y - top + 4);
  box(dark, x + 4, top, 4, y - top + 4);
  box('#ffffff99', x - 6, top + 1, 6, 2);
  if (kind) box('#83eeff', x - 7, y, 15, 3);
  oval(INK, x + (kind ? 0 : 4), y + 4, 12, 3);
  oval(light, x + (kind ? 0 : 4), y + 3, 11, 2);
}

function prop(p, x, y, kind) {
  if (kind === 0) {
    p.stamp(['.....k.....','...kkpkk...','..kppwppk..','.kppwwwppk.',
      'kppwwwwwppk','kpkpwkwpkpk','.k.kkkkk.k.','.....w.....','.....k.....','.....k.k...','.....kkk...'],
    { k: INK, w: '#fff6eb', p: '#fa5298' }, x - 10, y - 10, 2);
  } else if (kind === 1) {
    p.stamp(['...kkk...', '..kwwwk..', 'kkkwwwkkk','kwwyyywwk','kwwyyywwk','kkkwwwkkk',
      '..kwwwk..','...kkk.kk','kkk.g.kgk','kggkgkgk.','.kkkgkk..'],
    { k: INK, w: '#fffeec', y: '#f9911d', g: '#259b48' }, x - 8, y - 10, 2);
  } else {
    p.stamp(['..kkkkk..','.kyyyyyk.','kyykkkyyk','kyyk.kyyk','kyykkkyyk','.kyyyyyk.',
      '..kkykk..','...kyk...','...kykkk.','...kyyyk.','...kykkk.','...kyyyk.','...kkkkk.'],
    { k: INK, y: GOLD }, x - 8, y - 11, 2);
  }
}

function face(p, x, y, animal, blink) {
  const { box, oval } = p;
  const fur = ['#f7ecdf', '#b36040', '#5f5699'][animal], shade = ['#d7a8ad', '#7a3942', '#383462'][animal];
  for (const d of [-1, 1]) {
    const u = x + d * 10;
    if (animal === 2) {
      for (let j = 0; j < 9; j++) {
        box(INK, u - 2 - j / 2, y - 16 + j, 4 + j);
        if (j > 1) box(j > 4 ? '#ffa4af' : fur, u - j / 2, y - 16 + j, j);
      }
    } else {
      const h = animal ? 6 : 12, v = y - (animal ? 9 : 15);
      oval(INK, u, v, 5, h);
      oval(fur, u, v, 4, h - 1);
      oval(animal ? shade : '#ff96a5', u, v, 2, h - 3);
    }
  }
  oval(INK, x, y, 15, 12);
  oval(shade, x, y, 14, 11);
  oval(fur, x, y - 2, 14, 9);
  oval('#ffdab6', x, y + 5, 6, 4);
  for (const d of [-1, 1]) {
    box(INK, x + d * 6 - 1, y - 2, 3, blink ? 1 : 5);
    if (!blink) box('#ffffff', x + d * 6 - 1, y - 2);
    box(animal === 2 ? CREAM : '#ef8277', x + d * 10 - 2, y + 3, 4, 2);
  }
  box(INK, x - 2, y + 2, 5, 2);
  box(INK, x, y + 4, 1, 2);
  box(INK, x - 2, y + 6, 2);
  box(INK, x + 1, y + 6, 2);
}

function market(p, w, h) {
  const { box, oval } = p;
  const rand = scatter(914);
  box('#a7695c', 0, 0, w, h);
  for (let y = 30; y < h; y += 12) {
    for (let x = y % 24 ? -11 : 0; x < w; x += 23) {
      box(['#dd946c', '#eda77a', '#e19a72'][rand(3)], x, y, 22, 11);
      box('#ffc18b', x + 1, y, 20);
      box('#cc805d', x + 1 + rand(12), y + 4 + rand(6), 3, 1);
    }
  }
  for (let x = 0; x < w; x += 12) {
    const c = x % 24 ? '#fff0bd' : '#cf3959';
    box('#82465a', x, 32, 12, 14);
    oval(INK, x + 6, 43, 6, 6);
    oval(c, x + 6, 42, 5, 5);
    box(c, x + 1, 31, 11, 11);
  }
  for (const x of [0, w]) {
    for (let y = 52; y < h; y += 28) canopy(p, x, y, rand(955));
    for (let i = 0; i < 40; i++) {
      const u = x + (x ? -1 : 1) * rand(13), v = rand(h);
      oval('#b5304b', u, v, 3);
      oval('#ff7043', u, v - 1, 2);
      box(CREAM, u - 1, v - 2);
    }
  }
  box('#663855', 0, h - 35, w, 35);
  for (let x = -2; x < w; x += 24) {
    box('#ae5950', x, h - 33, 23, 33);
    box('#de8851', x + 1, h - 32, 21, 5);
    box('#703c4c', x + 3, h - 27, 2, 2);
  }
  return p.copy();
}

function paintScene(p, w, h, pad) {
  const { box, oval, text } = p;
  const restore = market(p, w, h);
  return (state, now, id, usingPad, mask) => {
    restore();
    const { suspects, detectives, evidence, accused } = state.critters;
    const mine = detectives.find(d => d.id === id);
    const beat = sceneryFrame(now, 120);
    const visible = clues(evidence | mask), shared = clues(evidence);
    box('#302547', 0, 0, w, 34);
    for (const [i, values] of visible.entries()) {
      const x = w / 2 + (i - 1) * 110;
      const local = values.length < shared[i].length;
      const ink = local ? GOLD : values.length < 3 ? MINT : '#ae9eb2';
      box(ink, x - 53, 3, 106, 28);
      box('#282443', x - 52, 4, 104, 26);
      text(local ? 'YOUR CLUE' : values.length < 3 ? 'SHARED' : 'MISSING', x, 11, ink);
      const name = values.length === 1 ? TRAITS[i][values[0]] : values.length === 2
        ? 'NO ' + TRAITS[i][[0, 1, 2].find(v => !values.includes(v))] : ['Animal?', 'Hat?', 'Item?'][i];
      text(name, x, 22, CREAM);
    }
    suspects.forEach((code, i) => {
      const pos = station(i, suspects.length, now, state.team.done);
      const x = Math.round(pad + pos.x / 2), y = Math.round(pad + pos.y / 2);
      const [animal, cap, item] = traits(code);
      const chosen = accused === i, cursor = mine?.cursor === i;
      const pop = chosen ? Math.abs(Math.sin(now / 120)) * 9 : 0;
      const v = Math.round(y - pop - ((beat + i) % 4 === 0 ? 2 : 0));
      oval('#73415c88', x + 1, y + 18, 25, 7);
      if (cursor) {
        oval(INK, x, y + 17, 25, 7);
        oval(GOLD, x, y + 17, 23, 5);
        oval(INK, x, y + 17, 20, 3);
        for (const d of [-1, 1]) {
          for (let a = 0; a < 7; a++) box(GOLD, x + d * (30 - a), y - 6 + a, 2, 13 - a * 2);
        }
      }
      for (const d of [-1, 1]) oval(INK, x + d * 6, v + 16 - (d > 0 ? beat : beat + 1) % 2, 5, 3);
      oval(INK, x, v + 8, 12, 9);
      oval('#277777', x, v + 8, 10, 7);
      box(GOLD, x, v + 11, 2, 2);
      face(p, x, v - 5, animal, (beat + i * 2) % 29 === 0);
      hat(p, x, v - 18, cap);
      prop(p, x + 16, v + 4, item);
      oval(INK, x + 12, v + 11, 4, 3);
      oval('#fff2d5', x + 12, v + 10, 3, 2);
      const votes = detectives.filter(d => d.vote === i && state.players[d.id]?.connected);
      const marks = detectives.filter(d => d.mark === i && state.players[d.id]?.connected);
      const badge = cursor ? GOLD : votes.length ? MINT : CREAM;
      box(INK, x - 16, y + 20, 32, 13);
      text('#' + (i + 1) + (votes.length ? ' ' + votes.length : ''), x, y + 26, badge);
      marks.forEach((d, j) => {
        const u = x - 18 + j % 6 * 7;
        oval(INK, u, y - 27 + Math.floor(j / 6) * 7, 4);
        oval(state.players[d.id].color, u, y - 27 + Math.floor(j / 6) * 7, 3);
      });
      if (chosen) {
        const caught = state.gameStage === 'caught';
        if (caught) {
          p.stamp(['..kkkkk..', '.kwwyyyk.', 'kwwyyyyyk', '.kbyyybk.', '..kbbbk..', '...kbk...', '....k....'],
            { k: INK, w: CREAM, y: GOLD, b: '#f27b35' }, x - 9, y - 38, 2);
          for (const d of [-1, 1]) text('+', x + d * 16, y - 31 + d * (beat % 4), CREAM);
        }
        box(INK, x - 25, y + 16, 50, 16);
        text(caught ? 'GOTCHA!' : 'OOPS!', x, y + 24, caught ? MINT : '#ff978b');
      }
    });
    const crew = detectives.filter(d => state.players[d.id]?.connected);
    const votes = crew.filter(d => d.vote === mine?.vote).length;
    const ready = crew.every(d => d.shared);
    const prompt = !mine ? 'WATCHING' : !mine.shared ? (usingPad ? 'A ' : '') + 'SHARE YOUR CLUE'
      : !ready ? 'WAITING FOR CLUES' : mine.vote >= 0 ? 'VOTED #' + (mine.vote + 1) + '  ' + votes + '/' + crew.length
        : (usingPad ? 'Y ' : '') + 'ARREST #' + (mine.cursor + 1) + '?';
    box(INK, 12, h - 28, w - 24, 22);
    text(prompt, 90, h - 17, MINT);
    const pitch = Math.min(16, Math.floor(132 / crew.length));
    crew.forEach((d, i) => {
      const x = 245 + (i - (crew.length - 1) / 2) * pitch;
      box(d === mine ? GOLD : '#736283', x - 5, h - 24, 10, 14);
      box(state.players[d.id].color, x - 4, h - 23, 8, 12);
      text(d.vote >= 0 ? d.vote + 1 : d.shared ? '+' : '?', x, h - 17, INK);
    });
  };
}

export function draw(g, state, pad, now, id, overlay, usingPad, privateMask) {
  const paint = fieldSurface(g.scene, 'acorn-market', (p, w, h) => paintScene(p, w, h, pad / 2));
  paint(state, now, id, usingPad, privateMask);
}
