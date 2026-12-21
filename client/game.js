import Phaser from 'phaser';
import { PLAYER_COLORS } from '../shared/constants.js';
import { VILLAGE } from '../shared/lobby.js';
import { arenaFor, inFieldGame } from '../shared/arena.js';
import { drawMeadow, drawTerritory } from './field-view.js';
import { drawMaze } from './maze-view.js';

import { drawPattern } from './pattern-view.js';
import { inArcade, runnerCue } from '../shared/arcade.js';
import { ARCADE_PAD, arcadeHeadline, drawArcade, drawArcadePlayer } from './arcade-view.js';
import { inRopeArena } from '../shared/rope.js';
import { COURT_WIDTH, COURT_HEIGHT, drawCourt, drawRopePlayer } from './rope-view.js';

import { drawRocks, rockControls } from './rock-view.js';
import { drawBrink } from './brink-view.js';
import { createFloor } from './platform-view.js';
import { animateWalker } from './crew.js';
import { animateVillagePlayer, drawVillage } from './village-view.js';
import villageMap from './assets/pixel/village.png';
import heroes from './assets/pixel/crew.png';
import tiles from './assets/pixel/tiles.png';

const PADDING = 48;
const toColor = (color) => Number.parseInt(color.replace('#', ''), 16);

function createCharacter(scene, color, number, seat) {
  const base = scene.add.ellipse(0, 0, 31, 12, color).setStrokeStyle(2, 0x261c30);
  const ring = scene.add.ellipse(0, 0, 36, 17).setStrokeStyle(2, 0xfff6cc);
  const sprite = scene.textures.exists('heroes')
    ? scene.add.image(0, 0, 'heroes', seat).setOrigin(.5, 22 / 24).setDisplaySize(48, 48)
    : scene.add.image(0, 0, '__WHITE').setDisplaySize(0, 0);
  const badge = scene.add.text(12, -8, number, {
    fontFamily: 'monospace', fontSize: '12px', fontStyle: 'bold', color: '#191b31',
    backgroundColor: PLAYER_COLORS[seat], padding: { x: 2, y: 1 },
  }).setOrigin(.5);
  const label = scene.add.text(0, -55, '', {
    fontFamily: 'system-ui', fontSize: '11px', fontStyle: 'bold', color: '#fff1c8',
    backgroundColor: '#211a30ed', padding: { x: 4, y: 2 },
  }).setOrigin(.5);
  const container = scene.add.container(0, 0, [ring, base, sprite, badge, label]);
  return { container, label, ring, base, badge, sprite, number };
}

export function createGame(session, controls, cue) {
  let scene;
  class PlatformScene extends Phaser.Scene {
    constructor() { super('platform'); }
    preload() {
      this.load.image('village', villageMap);
      this.load.spritesheet('heroes', heroes, { frameWidth: 24, frameHeight: 24 });
      this.load.image('tiles', tiles);
    }

    create() {
      scene = this;
      this.village = this.add.image(0, 0, 'village').setOrigin(0).setScale(3).setDepth(-5);
      this.floor = createFloor(this);
      this.board = this.add.graphics();
      this.aim = rockControls(this.game.canvas, session, PADDING);
      this.events.once('shutdown', () => this.aim.destroy());
      this.projectiles = this.add.graphics().setDepth(2000);
      this.ropeLayer = this.add.graphics();
      this.courtMarks = this.add.graphics().setDepth(2);
      this.arcadeTitle = this.add.text(340, 16, '', {
        fontFamily: 'system-ui', fontSize: '18px', fontStyle: 'bold', color: '#ffefc6',
      }).setOrigin(.5).setDepth(1000);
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
      if (this.fieldUnderlay) this.fieldUnderlay.visible = false;
      this.floor.image.setVisible(false);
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
      const village = state.mapName === 'Village';
      this.village.setVisible(village);
      graphics.clear();
      this.projectiles.clear();
      const target = this.aim.target();
      this.ropeLayer.clear();
      this.courtMarks.clear();
      const now = rope ? controls.ropeTime() : 0;
      const arcadeNow = arcade ? controls.arcadeTime() : 0;
      this.arcadeTitle.setVisible(arcade);
      if (village) drawVillage(graphics, state, PADDING, time);
      else if (pattern) {
        const me = state.players[session.playerId];
        const subject = me?.participating ? me : Object.values(state.players).find(p => p.participating && !p.traceDone);
        drawPattern(graphics, state, subject, subject === me ? (controls.position() || me) : subject);
      } else if (arcade) {
        // Drive both timing cues from the same frame, including between patches.
        if (state.gameId === 'runner' && cue && !cue.hidden) {
          const instruction = runnerCue(state, arcadeNow);
          if (cue.textContent !== instruction) {
            cue.textContent = instruction;
            cue.dataset.ready = String(instruction.includes('NOW!'));
          }
        }
        this.arcadeTitle.setText(arcadeHeadline(state, arcadeNow));
        drawArcade(graphics, state, arcadeNow, session.playerId);
      } else if (rope) drawCourt(graphics, this.ropeLayer, state, now);
      else if (field && state.gameId === 'territory') drawTerritory(graphics, state, PADDING);
      else if (field && state.gameId === 'bites') drawMeadow(graphics, state, PADDING, time);
      else if (field) drawMaze(graphics, state, PADDING);
      else {
        this.floor.image.setVisible(true);
        this.floor.draw(state, arena, PADDING, time);
        const clock = controls.arcadeTime();
        if (state.gameId === 'brink') drawBrink(graphics, state, PADDING, time, clock);
        if (state.phase === 'playing') drawRocks(this.projectiles, state, PADDING, clock, target);
      }
      const players = Object.values(state.players);
      // Keep field markers identifiable when the entire course fits on a phone.
      const displayRatio = this.scale.displaySize.width / width || 1;
      const fieldScale = Math.max(state.gameId === 'territory' ? 1.3 : 1, Math.min(2.2, 17 / (26 * displayRatio)));
      const walkScale = field ? fieldScale : Math.max(village ? 1.25 : 1, Math.min(1.55, .67 / displayRatio));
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
          character = createCharacter(this, toColor(player.color), number, seat);
          this.characters.set(player.id, character);
        }
        character.sprite.setVisible(true).setPosition(0, 0).setFlipX(false);
        character.sprite.setDisplaySize(48, 48);
        // At phone scale the bridge can be narrower than the sprite. Keep
        // the footprint inside one plank even when enlarging the character.
        const footprint = field && state.gameId === 'maze' ? Math.min(1, .9 / fieldScale) : 1;
        character.base.setVisible(true).setScale(footprint, 1);
        character.ring.setScale(footprint, 1);
        character.badge.setVisible(true);
        if (arcade) {
          character.lastGame = state.gameId;
          const position = local ? player : this.remotePosition(player, performance.now());
          const visual = local && state.gameId === 'runner' ? controls.visualRunner(player) : player;
          drawArcadePlayer(character, this.courtMarks, visual, state, local, position, arcadeNow);
          return;
        }
        const textSize = Math.min(20, Math.max(12, Math.ceil(10 / (walkScale * displayRatio))));
        if (character.textSize !== textSize || character.lastGame !== state.gameId) {
          character.textSize = textSize;
          character.lastGame = state.gameId;
          character.label.setFontSize(textSize);
          character.badge.setFontSize(rope ? 12 : textSize).setPosition(textSize, -8);
        }
        if (rope) {
          character.container.setVisible(player.participating);
          if (player.participating) drawRopePlayer(character, this.courtMarks, player, local, slots, now, controls, state);
          return;
        }
        character.container.setRotation(0);
        const shortName = [...player.name].length > 8 ? [...player.name].slice(0, 7).join('') + '…' : player.name;
        character.label.setText(local ? 'YOU' : shortName);
        // Numbers remain visible without twelve overlapping name plates during play.
        character.label.setVisible(local || (village && players.length <= 4));
        character.ring.setVisible(local);
        const visible = village || player.participating;
        character.container.setVisible(visible);
        if (!visible) return;
        const position = local ? (controls.position() || player) : this.remotePosition(player, performance.now());
        // Keep identity labels inside the canvas even against its top/side edges.
        const action = animateWalker(character, player, state, position, time, village, field);
        const fall = action === 'fall' && !field ? Math.min(1, (time - character.fell) / 450) : 0;
        const size = action === 'out' ? .7 : walkScale * (1 - fall * .5);
        if (village) animateVillagePlayer(character, player, state, time);
        if (fall) character.sprite.setY(35 * fall);
        const labelHalfWidth = character.label.width * size / 2 + 3;
        const labelX = Math.max(labelHalfWidth - PADDING - position.x,
          Math.min(0, this.scale.width - labelHalfWidth - PADDING - position.x));
        const y = PADDING + position.y;
        if (size > 1 && character.sprite.texture.key === 'heroes') {
          const height = Math.min(48, (y - 2) / size);
          character.sprite.setDisplaySize(height, height);
        }
        character.label.setPosition(labelX / size, y < 70 * size ? 22 : -58);
        // The colored base tracks the precise contact point, including on narrow bridges.
        const x = PADDING + position.x;
        character.container.setPosition(Math.round(x), Math.round(y));
        character.container.setDepth((local ? arena.height : 0) + position.y + 10);
        const falling = field && state.gameId === 'maze' && player.stunnedUntilMs > state.roundElapsedMs;
        if (!field && !village && player.alive && player.immuneUntilMs > state.roundElapsedMs) {
          this.courtMarks.lineStyle(3, 0xfffcde).strokeEllipse(x, y, 47, 24);
        }
        if (action === 'hit') {
          const elapsed = state.roundElapsedMs - player.hitAtMs;
          this.courtMarks.lineStyle(4, 0xffdd68, 1 - elapsed / 280).strokeCircle(x, y - 15, 17 + elapsed / 9);
        }
        character.container.setAlpha(fall ? 1 - fall * .7 : action === 'out' ? .22 : !player.connected || falling ? .5 : 1);
        character.container.setScale(size);
      });
    }
  }

  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: 'game-container',
    width: VILLAGE.width + PADDING * 2,
    height: VILLAGE.height + PADDING * 2,
    backgroundColor: '#10212c',
    banner: false,
    pixelArt: true,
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
    destroy: () => { scene?.aim?.destroy(); resizeObserver.disconnect(); game.destroy(true); },
    get fps() { return scene?.fps || 0; },
    get sceneCount() { return game.scene.scenes.length; },
    get renderedCharacters() { return scene ? Object.fromEntries([...scene.characters].map(([id, value]) => [id, {
      shape: value.sprite.texture.key === 'heroes' ? 'adventurer' : 'marker', frame: value.sprite.frame.name, visible: value.container.visible, alpha: value.container.alpha, number: value.number,
    }])) : {}; },
    get renderedPositions() { return scene ? Object.fromEntries([...scene.characters].map(([id, value]) => [id, { x: value.container.x - PADDING, y: value.container.y - PADDING }])) : {}; },
  };
}
