import Phaser from 'phaser';
import { PLAYER_COLORS, STEP_MS } from '../shared/constants.js';
import { GROVE, OBSERVATORY, VILLAGE } from '../shared/lobby.js';
import { arenaFor, inFieldGame } from '../shared/arena.js';
import { drawMeadow, drawTerritory, markPunch } from './field-view.js';
import { isPunchGame } from '../shared/field.js';
import { drawMaze } from './maze-view.js';
import { drawFuse, fuseControls, markFusePlayer } from './fuse-view.js';
import { drawFerry, drawFerryPlayer } from './ferry-view.js';
import { drawHeist, markHeistPlayer } from './heist-view.js';
import { drawGhosts } from './ghosts-view.js';
import { drawSwitches } from './switches-view.js';
import { drawBakery, markBaker } from './bakery-view.js';
import { drawMeteors } from './meteors-view.js';
import * as moving from './moving-view.js';
import * as critters from './critters-view.js';
import * as pantry from './pantry-view.js';
import * as railway from './railway-view.js';
import * as knight from './knight-view.js';
import * as gap from './gap-view.js';
import * as flock from './flock-view.js';
import * as sender from './sender-view.js';
import { drawStack } from './stack-view.js';
import { drawEcho } from './echo-view.js';
import { drawDive } from './dive-view.js';
import { drawPatch } from './patch-view.js';
import { drawSafari } from './safari-view.js';

import { drawPattern } from './pattern-view.js';
import { inArcade, runnerCue } from '../shared/arcade.js';
import { ARCADE_PAD, arcadeHeadline, drawArcade, drawArcadePlayer } from './arcade-view.js';
import { inRopeArena } from '../shared/rope.js';
import { COURT_WIDTH, COURT_HEIGHT, createJumpGuide, drawCourt, drawRopePlayer } from './rope-view.js';

import { drawRocks, rockControls } from './rock-view.js';
import { hasRocks } from '../shared/brink.js';
import { drawBrink } from './brink-view.js';
import { createFloor } from './platform-view.js';
import { animateWalker } from './crew.js';
import { animateVillagePlayer, drawVillage } from './village-view.js';
import { drawObservatory } from './observatory-view.js';
import { drawFestival } from './festival-view.js';
import { drawGrove, drawGust } from './grove-view.js';
import villageMap from './assets/pixel/village.png';
import heroes from './assets/pixel/crew.png';
import tiles from './assets/pixel/tiles.png';

const PADDING = 48;
const teamViews = { moving, critters, pantry, railway, knight, gap, flock, sender };
// These games paint their own players instead of the shared walking sprites.
const boards = { stack: drawStack, echo: drawEcho, dive: drawDive,
  patch: drawPatch, safari: drawSafari };
const toColor = (color) => Number.parseInt(color.replace('#', ''), 16);

function createCharacter(scene, seat) {
  const base = scene.add.ellipse(0, 0, 32, 14, toColor(PLAYER_COLORS[seat])).setStrokeStyle(2, 0x261c30);
  const ring = scene.add.ellipse(0, 0, 38, 20).setStrokeStyle(2, 0xfff6cc);
  const sprite = scene.textures.exists('heroes')
    ? scene.add.image(0, 0, 'heroes', seat).setOrigin(.5, 22 / 24).setDisplaySize(48, 48)
    : scene.add.image(0, 0, '__WHITE').setDisplaySize(0, 0);
  const label = scene.add.text(0, -55, '', {
    fontFamily: 'system-ui', fontSize: '11px', fontStyle: 'bold', color: '#fff1c8',
    backgroundColor: '#211a30ed', padding: { x: 4, y: 2 },
  }).setOrigin(.5);
  const container = scene.add.container(0, 0, [ring, base, sprite, label]);
  return { container, label, ring, base, sprite, seat };
}

export function createGame(session, controls, cue, jumpButton, playJumpCue) {
  let scene;
  // When the board is wider than the viewport proportionally, free up both
  // sides. Use the logical game size so moving the controls cannot flip this.
  const party = document.getElementById('party');
  function fitControls(width, height) {
    party.classList.toggle('controls-below', width / height >= window.innerWidth / window.innerHeight);
  }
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
      this.wind = fuseControls(this.game.canvas, session, PADDING);
      this.events.once('shutdown', () => {
        this.aim.destroy();
        this.wind.destroy();
      });
      this.projectiles = this.add.graphics().setDepth(2000);
      this.ropeLayer = this.add.graphics();
      this.jumpGuide = createJumpGuide(this, jumpButton, playJumpCue);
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
      if (this.samples.at(-1)?.mapName !== state.mapName) this.samples.length = 0;
      const sample = { time: performance.now(), mapName: state.mapName, phase: state.phase, round: state.round, players: {} };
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
      // A ring teleports a visitor in one step. Don't sweep them across the lobby.
      if (session.state.mapName === OBSERVATORY && Math.abs(a.x - b.x) > VILLAGE.width / 2) return b;
      const ratio = Math.max(0, Math.min(1, (target - before.time) / (after.time - before.time || 1)));
      return { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
    }

    update(time, delta) {
      this.fps = Math.round(this.game.loop.actualFps);
      controls.update(delta);
      const pad = controls.usingPad ? controls.pad : null;
      this.aim.gamepad(pad, delta);
      this.wind.gamepad(pad, delta);
      const state = session.state;
      if (this.fieldUnderlay) this.fieldUnderlay.visible = false;
      this.floor.image.setVisible(false);
      if (!state) { this.board?.clear(); return; }
      const graphics = this.board;
      if (state.phase === 'final') {
        if (state.session.ceremonyStep < 0) return;
        if (this.scale.width !== 768 || this.scale.height !== 432) this.scale.setGameSize(768, 432);
        this.village.setVisible(false);
        this.arcadeTitle.setVisible(false);
        for (const layer of [graphics, this.projectiles, this.ropeLayer, this.courtMarks]) layer.clear();
        for (const { container } of this.characters.values()) container.setVisible(false);
        const elapsed = state.serverTime - state.session.ceremonyStartedAt + Math.min(100, performance.now() - controls.lastSnapshotAt);
        drawFestival(this, { ...state.session, standings: state.standings }, Math.max(0, elapsed));
        return;
      }
      const arena = arenaFor(state);
      const rope = inRopeArena(state);
      const arcade = inArcade(state);
      const field = inFieldGame(state);
      const drawBoard = field && boards[state.gameId];
      const teamView = field && teamViews[state.gameId];
      const pattern = state.gameId === 'pattern' && ['intro', 'countdown', 'playing', 'results'].includes(state.phase);
      const width = pattern ? arena.width : rope ? COURT_WIDTH : arena.width + (arcade ? ARCADE_PAD : PADDING) * 2;
      const height = pattern ? arena.height : rope ? COURT_HEIGHT : arena.height + (arcade ? ARCADE_PAD : PADDING) * 2;
      if (this.scale.width !== width || this.scale.height !== height) {
        fitControls(width, height);
        this.scale.setGameSize(width, height);
      }
      const observatory = state.mapName === OBSERVATORY;
      const grove = state.mapName === GROVE;
      const village = state.mapName === 'Village';
      const lobby = village || observatory || grove;
      this.village.setVisible(village);
      graphics.clear();
      this.projectiles.clear();
      const target = this.aim.target();
      this.ropeLayer.clear();
      this.courtMarks.clear();
      const now = rope ? controls.ropeTime() : 0;
      const prompt = this.jumpGuide(rope ? state : null, session, controls, now);
      const arcadeNow = controls.arcadeTime();
      this.arcadeTitle.setVisible(arcade);
      if (observatory) drawObservatory(graphics, state, PADDING);
      else if (grove) drawGrove(graphics, state, PADDING);
      else if (village) drawVillage(graphics, state, PADDING, time);
      else if (pattern) {
        const me = state.players[session.playerId];
        const subject = me?.participating ? me : Object.values(state.players).find(p => p.participating && !p.traceDone);
        drawPattern(graphics, state, subject, subject === me ? (controls.position() || me) : subject);
      } else if (arcade) {
        // Drive both timing cues from the same frame, including between patches.
        const me = state.players[session.playerId];
        if (state.gameId === 'runner' && cue && !cue.hidden) {
          const instruction = runnerCue(state, arcadeNow, me, controls.touchEnabled, controls.usingPad);
          if (cue.textContent !== instruction) {
            cue.textContent = instruction;
            cue.dataset.ready = String(instruction.includes('NOW!'));
          }
        }
        this.arcadeTitle.setText(arcadeHeadline(state, arcadeNow, me, controls.touchEnabled, controls.usingPad));
        drawArcade(graphics, state, arcadeNow, session.playerId);
      } else if (rope) drawCourt(graphics, this.ropeLayer, state, now, prompt);
      else if (field && state.gameId === 'territory') drawTerritory(graphics, state, PADDING);
      else if (field && state.gameId === 'bites') drawMeadow(graphics, state, PADDING, time);
      else if (field && state.gameId === 'fuse') drawFuse(graphics, state, PADDING, arcadeNow, session.playerId);
      else if (field && state.gameId === 'ferry') drawFerry(graphics, state, PADDING, arcadeNow, session.playerId, session.ferryChoice);
      else if (field && state.gameId === 'heist') drawHeist(graphics, state, PADDING, arcadeNow, session.playerId);
      else if (field && state.gameId === 'ghosts') drawGhosts(graphics, state, PADDING, arcadeNow, session.playerId, this.projectiles);
      else if (field && state.gameId === 'switches') drawSwitches(graphics, state, PADDING, arcadeNow, this.projectiles);
      else if (field && state.gameId === 'bakery') drawBakery(graphics, state, PADDING, arcadeNow, session.playerId);
      else if (field && state.gameId === 'meteors') drawMeteors(graphics, state, PADDING, arcadeNow, session.playerId, this.projectiles);
      else if (teamView) teamView.draw(graphics, state, PADDING, arcadeNow, session.playerId,
        this.projectiles, controls.usingPad, session.privateClue);
      else if (drawBoard) drawBoard(graphics, state, PADDING, arcadeNow, session.playerId, session.echoAnswer, controls.usingPad);
      else if (field) drawMaze(graphics, state, PADDING);
      else {
        this.floor.image.setVisible(true);
        this.floor.draw(state, arena, PADDING, time);
        if (state.gameId === 'brink') drawBrink(graphics, state, PADDING, time, arcadeNow);
      }
      const rocks = state.phase === 'playing' && hasRocks(state.gameId);
      if (rocks) drawRocks(this.projectiles, state, PADDING, arcadeNow, target);
      const players = Object.values(state.players);
      // Keep field markers identifiable when the entire course fits on a phone.
      const displayRatio = this.scale.displaySize.width / width || 1;
      const fieldScale = Math.max(state.gameId === 'territory' ? 1.3 : 1, Math.min(2.2, 17 / (26 * displayRatio)));
      const walkScale = field ? fieldScale : Math.max(lobby ? 1.25 : 1, Math.min(1.55, .67 / displayRatio));
      const slots = rope ? {
        jumpers: players.filter(p => p.participating && p.alive).map(p => p.id),
        pullers: players.filter(p => p.participating && !p.alive).map(p => p.id),
      } : null;
      for (const [id, character] of this.characters) {
        if (!state.players[id]) { character.container.destroy(); this.characters.delete(id); }
      }
      players.forEach((player) => {
        let character = this.characters.get(player.id);
        if (pattern || drawBoard || (teamView && !teamView.mark)) {
          character?.container.setVisible(false);
          return;
        }
        const local = player.id === session.playerId;
        const seat = Math.max(0, PLAYER_COLORS.indexOf(player.color));
        if (!character || character.seat !== seat) {
          character?.container.destroy();
          character = createCharacter(this, seat);
          this.characters.set(player.id, character);
        }
        character.sprite.setVisible(true).setPosition(0, 0).setFlipX(false);
        character.sprite.setDisplaySize(48, 48);
        // At phone scale the bridge can be narrower than the sprite. Keep
        // the footprint inside one plank even when enlarging the character.
        const footprint = field && state.gameId === 'maze' ? Math.min(1, .9 / fieldScale) : 1;
        character.base.setVisible(true).setScale(footprint, 1);
        character.ring.setScale(footprint, 1);
        if (field && state.gameId === 'ferry') {
          character.textSize = null;
          drawFerryPlayer(character, this.courtMarks, player, state, local, PADDING, arcadeNow);
          return;
        }
        if (arcade) {
          character.lastGame = state.gameId;
          const position = local ? player : this.remotePosition(player, performance.now());
          const visual = local && state.gameId === 'runner' ? controls.visualRunner(player) : player;
          drawArcadePlayer(character, this.courtMarks, visual, state, local, position, arcadeNow);
          return;
        }
        const textSize = Math.min(22, Math.max(13, Math.ceil(11 / (walkScale * displayRatio))));
        if (character.textSize !== textSize || character.lastGame !== state.gameId) {
          character.textSize = textSize;
          character.lastGame = state.gameId;
          character.label.setFontSize(textSize);
        }
        if (rope) {
          character.container.setVisible(player.participating);
          if (player.participating) drawRopePlayer(character, this.courtMarks, player, local, slots, now, controls, state);
          return;
        }
        character.container.setRotation(0);
        // Keep the local label clear of other nameplates on crowded boards.
        const showName = !local && lobby && players.length <= 4;
        character.label.setVisible(local || showName);
        if (local) character.label.setText('YOU');
        else if (showName) {
          const name = [...player.name];
          character.label.setText(name.length > 8 ? name.slice(0, 7).join('') + '…' : player.name);
        }
        character.ring.setVisible(local);
        // Give finishers a brief cheer, then clear the narrow bridge for the next runner.
        const leftCourse = field && state.gameId === 'maze' && !player.alive &&
          (player.finishedAtMs < 0 || state.roundElapsedMs - player.finishedAtMs > 700);
        const out = field && (state.gameId === 'fuse' || state.gameId === 'heist') && !player.alive;
        const visible = lobby || (player.participating && !leftCourse && !out);
        character.container.setVisible(visible);
        if (!visible) return;
        const position = local ? (controls.position() || player) : this.remotePosition(player, performance.now());
        const action = animateWalker(character, player, state, position, time, lobby, field,
          lobby && local ? controls.direction() : null);
        const fall = action === 'fall' && !field ? Math.min(1, (time - character.fell) / 450) : 0;
        const size = action === 'out' ? .7 : walkScale * (1 - fall * .5);
        if (village) animateVillagePlayer(character, player, state, time);
        if (fall) character.sprite.setY(35 * fall);
        const x = PADDING + position.x;
        const y = PADDING + position.y;
        if (grove && player.connected && state.tick * STEP_MS < player.windUntilMs) {
          drawGust(graphics, x, y, character.facing, action === 'walk', time);
        }
        if (size > 1 && character.sprite.texture.key === 'heroes') {
          const height = Math.min(48, (y - 2) / size);
          character.sprite.setDisplaySize(height, height);
        }
        if (character.label.visible) {
          // Follow the sprite over springs. Only tuck the label under the feet
          // when there is no room above the head at the top of the board.
          const { label, sprite } = character;
          const halfWidth = label.width * size / 2 + 3;
          const dx = Math.max(halfWidth - x, Math.min(0, this.scale.width - halfWidth - x));
          const above = Math.min(0, sprite.y) - sprite.displayHeight * sprite.originY - label.height / 2 - 4;
          label.setPosition(dx / size, y + (above - label.height / 2) * size >= 2 ? above : 13 + label.height / 2);
        }
        // The colored base tracks the precise contact point, including on narrow bridges.
        character.container.setPosition(Math.round(x), Math.round(y));
        character.container.setDepth((local ? arena.height : 0) + position.y + 10);
        const falling = field && state.gameId === 'maze' && player.stunnedUntilMs > state.roundElapsedMs;
        if (rocks && player.alive && player.rockImmuneUntilMs > state.roundElapsedMs) {
          this.courtMarks.lineStyle(3, 0xfffcde).strokeEllipse(x, y, 58 * size, 33 * size);
        }
        if (action === 'hit') {
          const elapsed = state.roundElapsedMs - player.hitAtMs;
          this.courtMarks.lineStyle(4, 0xffdd68, 1 - elapsed / 280).strokeCircle(x, y - 15, 17 + elapsed / 9);
        }
        character.container.setAlpha(fall ? 1 - fall * .7 : action === 'out' ? .22 : !player.connected || falling ? .5 : 1);
        character.container.setScale(size);
        if (state.phase === 'playing' && player.alive && isPunchGame(state.gameId)) markPunch(this.projectiles, player, x, y, size, arcadeNow);
        if (field && state.gameId === 'fuse') markFusePlayer(this.projectiles, player, state, x, y, size, arcadeNow, local);
        if (field && state.gameId === 'heist') markHeistPlayer(this.projectiles, player, state, x, y, size, arcadeNow, local);
        if (field && state.gameId === 'bakery') markBaker(this.projectiles, player, x, y, size);
        if (teamView?.mark) teamView.mark(this.projectiles, player, state, x, y, size, arcadeNow, local, character);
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
    // phone scrolling and zoom outside of deliberate aiming gestures.
    input: { keyboard: false, mouse: false, touch: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: PlatformScene,
  });
  // Phase changes resize the parent without necessarily resizing the window.
  const resizeObserver = new ResizeObserver(() => {
    if (!game.scale.canvas) return;
    fitControls(game.scale.width, game.scale.height);
    game.scale.getParentBounds();
    game.scale.refresh();
  });
  resizeObserver.observe(document.getElementById('game-container'));
  return {
    capture: (state) => scene?.capture(state),
    destroy: () => {
      scene?.aim?.destroy();
      scene?.wind?.destroy();
      resizeObserver.disconnect();
      game.destroy(true);
    },
    get fps() { return scene?.fps || 0; },
    get sceneCount() { return game.scene.scenes.length; },
    get renderedCharacters() { return scene ? Object.fromEntries([...scene.characters].map(([id, value]) => [id, {
      shape: value.sprite.texture.key === 'heroes' ? 'adventurer' : 'marker', frame: value.sprite.frame.name,
      visible: value.container.visible, alpha: value.container.alpha,
      label: value.container.visible && value.label.visible ? value.label.text : '',
    }])) : {}; },
    get renderedPositions() { return scene ? Object.fromEntries([...scene.characters].map(([id, value]) => [id, { x: value.container.x - PADDING, y: value.container.y - PADDING }])) : {}; },
  };
}
