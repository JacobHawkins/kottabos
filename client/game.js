import Phaser from 'phaser';
import { ARENA, PLAYER_COLORS, TILE_WARNING, TILE_GONE, TILE_WARNING_MS } from '../shared/constants.js';
import { arenaFor, inFieldGame } from '../shared/arena.js';
import { drawMeadow, drawTerritory } from './field-view.js';
import { drawMaze } from './maze-view.js';

import { drawPattern } from './pattern-view.js';
import { inArcade } from '../shared/arcade.js';
import { ARCADE_PAD, arcadeHeadline, drawArcade, drawArcadePlayer } from './arcade-view.js';
import { inRopeArena } from '../shared/rope.js';
import { COURT_WIDTH, COURT_HEIGHT, drawCourt, drawRopePlayer } from './rope-view.js';

const PADDING = 50;
const SIZE = ARENA.width + PADDING * 2;
const toColor = (color) => Number.parseInt(color.replace('#', ''), 16);

function createCharacter(scene, color, number) {
  const body = scene.add.circle(0, -13, 13, color).setStrokeStyle(2, 0x102331);
  const ring = scene.add.circle(0, -13, 16).setStrokeStyle(2, 0xffffff);
  const badge = scene.add.text(0, -13, number, {
    fontFamily: 'monospace', fontSize: '12px', fontStyle: 'bold', color: '#102331',
  }).setOrigin(.5);
  const label = scene.add.text(0, -40, '', {
    fontFamily: 'monospace', fontSize: '11px', color: '#fffce8',
    backgroundColor: '#102331', padding: { x: 4, y: 2 },
  }).setOrigin(.5);
  const container = scene.add.container(0, 0, [ring, body, badge, label]);
  return { container, label, ring, number };
}

function drawTiles(graphics, state, arena, time) {
  graphics.fillStyle(0x081722, 0.5);
  graphics.fillRoundedRect(PADDING - 9, PADDING + 10, arena.width + 18, arena.height + 12, 10);
  const warningPulse = (Math.sin(time / 190) + 1) / 2;
  for (let index = 0; index < state.tiles.length; index++) {
    const col = index % arena.columns;
    const row = Math.floor(index / arena.columns);
    const x = PADDING + col * arena.tileSize;
    const y = PADDING + row * arena.tileSize;
    const tile = state.tiles[index];
    if (tile === TILE_GONE) {
      if (!state.tileGoneAtMs[index]) continue;
      graphics.fillStyle(0x0c1b27);
      graphics.fillRoundedRect(x + 3, y + 3, 58, 58, 5);
      graphics.lineStyle(1, 0x27414c, 0.65);
      graphics.strokeRoundedRect(x + 3, y + 3, 58, 58, 5);
      graphics.fillStyle(0x45616b, 0.5);
      graphics.fillCircle(x + 32, y + 32, 1.5);
      continue;
    }
    const warning = tile === TILE_WARNING;
    graphics.fillStyle(warning ? 0x99703d : 0x345951);
    graphics.fillRoundedRect(x + 2, y + 7, 60, 55, 5);
    graphics.fillStyle(warning ? (warningPulse > .5 ? 0xf2be73 : 0xd79b55) : ((col + row) % 2 ? 0x648b7c : 0x6d9687));
    graphics.fillRoundedRect(x + 2, y + 2, 60, 55, 5);
    graphics.lineStyle(1, warning ? 0xffd79a : 0xa5c7a8, warning ? .85 : .3);
    graphics.strokeRoundedRect(x + 3, y + 3, 58, 52, 4);
    if (warning) {
      const remaining = Math.max(0, Math.min(1,
        ((state.tileGoneAtMs?.[index] ?? state.roundElapsedMs + TILE_WARNING_MS) - state.roundElapsedMs) / TILE_WARNING_MS));
      graphics.fillStyle(0x513d2a, .5);
      graphics.fillRoundedRect(x + 9, y + 47, 46, 4, 2);
      graphics.fillStyle(0xfff0bc);
      graphics.fillRoundedRect(x + 9, y + 47, Math.max(1, 46 * remaining), 4, 2);
      graphics.lineStyle(2, 0x765730, .7);
      graphics.lineBetween(x + 27, y + 19, x + 36, y + 26);
      graphics.lineBetween(x + 36, y + 26, x + 27, y + 37);
      graphics.fillStyle(0x513d2a, .75);
      graphics.fillCircle(x + 44, y + 12, 2);
    }
  }
}

export function createGame(session, controls) {
  let scene;
  class PlatformScene extends Phaser.Scene {
    constructor() { super('platform'); }
    create() {
      scene = this;
      this.board = this.add.graphics();
      this.ropeLayer = this.add.graphics();
      this.courtMarks = this.add.graphics().setDepth(2);
      this.arcadeTitle = this.add.text(20, 5, '', { fontFamily: 'monospace', fontSize: '12px', color: '#cbe7dc' }).setDepth(1000);
      this.characters = new Map();
      this.samples = [];
      this.fps = 0;
    }

    capture(state) {
      if (!this.board) return;
      const sample = { time: performance.now(), phase: state.phase, round: state.round, players: {} };
      for (const player of Object.values(state.players)) sample.players[player.id] = { x: player.x, y: player.y };
      this.samples.push(sample);
      if (this.samples.length > 12) this.samples.shift();
    }

    remotePosition(player, now) {
      const target = now - 100;
      const samples = this.samples.filter((sample) => sample.round === session.state.round &&
        sample.phase === session.state.phase && sample.players[player.id]);
      let before = samples[0];
      let after = samples.at(-1);
      for (const sample of samples) {
        if (sample.time <= target) before = sample;
        if (sample.time >= target) { after = sample; break; }
      }
      if (!before || !after) return player;
      const a = before.players[player.id], b = after.players[player.id];
      const ratio = Math.max(0, Math.min(1, (target - before.time) / (after.time - before.time || 1)));
      return { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
    }

    update(time, delta) {
      this.fps = Math.round(this.game.loop.actualFps);
      controls.update(delta);
      const state = session.state;
      if (!state) { this.board?.clear(); return; }
      const graphics = this.board;
      const arena = arenaFor(state);
      const rope = inRopeArena(state);
      const arcade = inArcade(state);
      const field = inFieldGame(state);
      const pattern = state.gameId === 'pattern' && ['intro', 'countdown', 'playing', 'results'].includes(state.phase);
      const width = pattern ? arena.width : rope ? COURT_WIDTH : arena.width + (arcade ? ARCADE_PAD : PADDING) * 2;
      const height = pattern ? arena.height : rope ? COURT_HEIGHT : arena.height + (arcade ? ARCADE_PAD : PADDING) * 2;
      if (this.scale.width !== width || this.scale.height !== height) this.scale.setGameSize(width, height);
      graphics.clear();
      this.ropeLayer.clear();
      this.courtMarks.clear();
      const now = rope ? controls.ropeTime() : 0;
      const arcadeNow = arcade ? controls.arcadeTime() : 0;
      this.arcadeTitle.setVisible(arcade);
      if (pattern) {
        const me = state.players[session.playerId];
        const subject = me?.participating ? me : Object.values(state.players).find(p => p.participating && !p.traceDone);
        drawPattern(graphics, state, subject, subject === me ? (controls.position() || me) : subject);
      } else if (arcade) { this.arcadeTitle.setText(arcadeHeadline(state, arcadeNow)); drawArcade(graphics, state, arcadeNow, session.playerId); }
      else if (rope) drawCourt(graphics, this.ropeLayer, state, now);
      else if (field && state.gameId === 'territory') drawTerritory(graphics, state, PADDING);
      else if (field && state.gameId === 'bites') drawMeadow(graphics, state, PADDING, time);
      else if (field) drawMaze(graphics, state, PADDING);
      else drawTiles(graphics, state, arena, time);
      const players = Object.values(state.players);
      // Keep field markers identifiable when the entire course fits on a phone.
      const displayRatio = this.scale.displaySize.width / width || 1;
      const fieldScale = Math.max(state.gameId === 'territory' ? 1.3 : 1, Math.min(2.2, 17 / (26 * displayRatio)));
      const slots = rope ? {
        jumpers: players.filter(p => p.participating && p.alive).map(p => p.id),
        pullers: players.filter(p => p.participating && !p.alive).map(p => p.id),
      } : null;
      for (const [id, character] of this.characters) {
        if (!state.players[id]) { character.container.destroy(); this.characters.delete(id); }
      }
      players.forEach((player) => {
        let character = this.characters.get(player.id);
        if (pattern) {
          character?.container.setVisible(false);
          return;
        }
        const local = player.id === session.playerId;
        const seat = Math.max(0, PLAYER_COLORS.indexOf(player.color));
        const number = String(seat + 1).padStart(2, '0');
        if (!character || character.number !== number) {
          character?.container.destroy();
          character = createCharacter(this, toColor(player.color), number);
          this.characters.set(player.id, character);
        }
        if (arcade) {
          const position = local ? player : this.remotePosition(player, performance.now());
          const visual = local && state.gameId === 'runner' ? controls.visualRunner(player) : player;
          drawArcadePlayer(character, this.courtMarks, visual, state, local, position, arcadeNow);
          return;
        }
        character.label.setFontSize(field ? Math.min(22, Math.max(10, Math.ceil(10 / (fieldScale * displayRatio)))) : 10);
        if (rope) {
          character.container.setVisible(player.participating);
          if (player.participating) drawRopePlayer(character, this.courtMarks, player, local, slots, now, controls, state);
          return;
        }
        character.container.setRotation(0);
        const lobby = state.phase === 'lobby' || state.phase === 'gameVote' || state.phase === 'waiting' && !state.sessionRound;
        const shortName = [...player.name].length > 12 ? [...player.name].slice(0, 11).join('') + '…' : player.name;
        character.label.setText(local ? `${number} · YOU` : shortName);
        // Numbers remain visible without twelve overlapping name plates during play.
        character.label.setVisible(lobby || local);
        character.ring.setVisible(local);
        const visible = lobby || player.participating;
        character.container.setVisible(visible);
        if (!visible) return;
        const position = local ? (controls.position() || player) : this.remotePosition(player, performance.now());
        // Keep identity labels inside the canvas even against its top/side edges.
        const size = !lobby && !player.alive ? .7 : field ? fieldScale : 1;
        const labelHalfWidth = character.label.width * size / 2 + 3;
        const labelX = Math.max(labelHalfWidth - PADDING - position.x,
          Math.min(0, this.scale.width - labelHalfWidth - PADDING - position.x));
        const labelBelow = field ? PADDING + position.y < 50 * size : position.y < 22;
        character.label.setPosition(labelX / size, labelBelow ? 33 : -49);
        // The marker's center is the contact point on bridges, paint and pickups.
        const centerOffset = field ? 13 * size : 0;
        character.container.setPosition(PADDING + position.x, PADDING + position.y + centerOffset);
        character.container.setDepth((local ? arena.height : 0) + position.y + 10);
        const falling = field && state.gameId === 'maze' && player.stunnedUntilMs > state.roundElapsedMs;
        character.container.setAlpha(!lobby && !player.alive ? .22 : !player.connected || falling ? .5 : 1);
        character.container.setScale(size);
      });
    }
  }

  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: 'game-container',
    width: SIZE,
    height: SIZE,
    backgroundColor: '#10212c',
    banner: false,
    audio: { noAudio: true },
    // The page controller owns input; the decorative canvas must allow normal
    // phone scrolling and zoom. Only the thumb joystick suppresses gestures.
    input: { keyboard: false, mouse: false, touch: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: PlatformScene,
  });
  // Phase changes resize the parent without necessarily resizing the window.
  const resizeObserver = new ResizeObserver(() => {
    if (!game.scale.canvas) return;
    game.scale.getParentBounds();
    game.scale.refresh();
  });
  resizeObserver.observe(document.getElementById('game-container'));
  return {
    capture: (state) => scene?.capture(state),
    destroy: () => { resizeObserver.disconnect(); game.destroy(true); },
    get fps() { return scene?.fps || 0; },
    get sceneCount() { return game.scene.scenes.length; },
    get renderedCharacters() { return scene ? Object.fromEntries([...scene.characters].map(([id, value]) => [id, {
      shape: 'circle', visible: value.container.visible, alpha: value.container.alpha, number: value.number,
    }])) : {}; },
    get renderedPositions() { return scene ? Object.fromEntries([...scene.characters].map(([id, value]) => [id, { x: value.container.x - PADDING, y: value.container.y - PADDING }])) : {}; },
  };
}
