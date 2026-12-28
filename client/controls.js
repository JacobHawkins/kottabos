import { STEP_MS } from '../shared/constants.js';
import { movePlayer, normalizeInput } from '../shared/movement.js';
import { canMoveInParty } from '../shared/party.js';
import { arenaFor, PAINT_SPEED } from '../shared/arena.js';
import { isPunchGame, punchAction } from '../shared/field.js';
import { GamepadInput } from './gamepad.js';
import { coopControls } from './coop-controls.js';
import { moveVillage } from '../shared/lobby.js';
import { moveBrink, movePlatform } from '../shared/brink.js';
import { moveFuse } from '../shared/fuse.js';
import { moveHeist } from '../shared/heist.js';
import { inRopeArena, NEXT_JUMP_MS } from '../shared/rope.js';
import { inArcade, RUN_JUMP_MS, DUCK_MS, WIND_MS, SPEED_SHOT_MS } from '../shared/arcade.js';

const MOVEMENT_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const TOUCH_SETTING = 'kottabos.touch-controls';

export function joystickDirection(x, y, radius) {
  const distance = Math.hypot(x, y);
  const deadZone = radius * 0.12;
  if (distance <= deadZone || radius <= 0) return { x: 0, y: 0 };
  const strength = Math.min(1, (distance - deadZone) / (radius - deadZone));
  return { x: x / distance * strength, y: y / distance * strength };
}

// One controller for the page lifetime, independent of reconnecting Room objects.
export class Controls {
  constructor(session, { joystick, toggle, panel, hint, arena, actionButton, secondaryButton, onPadButton, padMenu } = {}) {
    this.session = session;
    this.gamepad = new GamepadInput();
    this.onPadButton = onPadButton;
    this.padMenu = padMenu;
    this.usingPad = false;
    this.padConnected = false;
    this.pad = null;
    this.keys = new Set();
    this.pending = [];
    this.sequence = 0;
    this.accumulator = 0;
    this.predicted = null;
    this.round = -1;
    this.correction = 0;
    this.pointerId = null;
    this.touch = { x: 0, y: 0 };
    this.joystick = joystick;
    this.toggle = toggle;
    this.panel = panel;
    this.hint = hint;
    this.phase = '';
    this.wasMovable = false;
    this.lastSnapshotAt = performance.now();
    this.localJump = null;
    arena?.addEventListener('pointerdown', event => {
      if (this.session.state?.gameId === 'rope' && event.button === 0) this.ropeAction();
    });
    actionButton?.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      // Wind only here. Keyboard events and native button activation both
      // use primaryAction, so neither can add winds alongside pointer taps.
      if (this.session.state?.gameId === 'windup') this.arcadeAction('wind');
      else this.primaryAction();
    });
    actionButton?.addEventListener('click', event => { if (event.detail === 0) this.primaryAction(); });
    const secondaryAction = () => this.arcadeAction(this.session.state?.gameId === 'rocket' ? 'right' : 'duck');
    secondaryButton?.addEventListener('pointerdown', event => { if (event.button === 0) secondaryAction(); });
    secondaryButton?.addEventListener('click', event => { if (event.detail === 0) secondaryAction(); });
    window.addEventListener('pointerdown', () => { this.usingPad = false; }, true);
    window.addEventListener('keydown', (event) => {
      this.usingPad = false;
      const runner = inArcade(this.session.state) && this.session.state.gameId === 'runner';
      const editing = event.target.closest?.('input,textarea,select,a,[contenteditable=true]');
      if (this.session.state?.gameId === 'rocket' && this.session.state.phase === 'playing' && !editing) {
        const side = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' }[event.code];
        if (side) {
          event.preventDefault();
          if (!event.repeat) this.arcadeAction(side);
          return;
        }
      }
      if (runner && !editing && event.code === 'Space') { event.preventDefault(); return; }
      if (runner && !editing && this.session.state.phase === 'playing') {
        const action = this.me?.alive ? ({ ArrowUp: 'jump', KeyW: 'jump', ArrowDown: 'duck', KeyS: 'duck' })[event.code]
          : event.code === 'Enter' && (event.target === actionButton || !event.target.closest?.('button')) ? 'speed' : null;
        if (action) {
          event.preventDefault();
          if (!event.repeat) this.arcadeAction(action);
          return;
        }
      }
      if (this.session.state?.gameId === 'pattern' && event.code === 'Enter' &&
          !editing && !event.target.closest?.('button') && this.canMove()) {
        event.preventDefault();
        if (!event.repeat) this.finishShape();
        return;
      }
      const actionKey = event.code === 'Space' || event.key === 'Enter' &&
        (event.target === actionButton || event.target === secondaryButton);
      if (actionKey && (inRopeArena(this.session.state) || inArcade(this.session.state) ||
          isPunchGame(this.session.state?.gameId)) && this.session.state.phase === 'playing') {
        if (event.target !== actionButton && event.target !== secondaryButton && event.target.closest?.('input,textarea,select,button,a,[contenteditable=true]')) return;
        event.preventDefault();
        if (!event.repeat) {
          if (event.target === secondaryButton) secondaryAction();
          else this.primaryAction();
        }
        return;
      }
      if (!MOVEMENT_KEYS.has(event.code) || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || event.target.isContentEditable) return;
      if (this.canSteer()) {
        event.preventDefault();
        // A held key can keep auto-repeating after travel cleared movement.
        if (this.phase !== 'lobby' || !event.repeat) this.keys.add(event.code);
      }
    });
    window.addEventListener('keyup', (event) => {
      if (inArcade(this.session.state) && this.session.state.gameId === 'runner' && event.code === 'Space' &&
          !event.target.closest?.('input,textarea,select,a,[contenteditable=true]')) event.preventDefault();
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => { this.blurred = true; this.clear(); });
    window.addEventListener('focus', () => { this.blurred = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
    window.addEventListener('pagehide', () => this.clear());
    window.addEventListener('resize', () => this.clear());
    this.setupTouch();
  }

  setupTouch() {
    if (!this.joystick) return;
    const coarse = window.matchMedia('(any-pointer: coarse)');
    let preference;
    try { preference = localStorage.getItem(TOUCH_SETTING); } catch { /* Optional preference. */ }
    this.touchEnabled = preference ? preference === 'on' : coarse.matches || navigator.maxTouchPoints > 0;
    coarse.addEventListener('change', () => {
      // Once touch is detected, keep it available until the player turns it
      // off. Hybrid devices can temporarily report a mouse as their pointer.
      if (preference || this.touchEnabled || !(coarse.matches || navigator.maxTouchPoints > 0)) return;
      this.clear();
      this.touchEnabled = true;
      this.renderTouch();
    });
    this.toggle?.addEventListener('click', () => {
      this.clear();
      this.touchEnabled = !this.touchEnabled;
      preference = this.touchEnabled ? 'on' : 'off';
      try { localStorage.setItem(TOUCH_SETTING, preference); } catch { /* Optional preference. */ }
      this.renderTouch();
    });
    this.joystick.addEventListener('pointerdown', (event) => {
      if (!this.touchEnabled || !this.canSteer() || this.pointerId !== null || event.button !== 0) return;
      event.preventDefault();
      this.pointerId = event.pointerId;
      // Capture first: no movement is accepted if the browser cannot own the drag.
      try { this.joystick.setPointerCapture(event.pointerId); }
      catch { this.releaseTouch(); return; }
      this.joystick.focus({ preventScroll: true });
      this.moveTouch(event);
    });
    this.joystick.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.pointerId) return;
      event.preventDefault();
      if (!this.canSteer() || event.buttons === 0) this.releaseTouch();
      else this.moveTouch(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.joystick.addEventListener(type, (event) => {
        if (event.pointerId === this.pointerId) this.releaseTouch();
      });
    }
    this.renderTouch();
  }

  moveTouch(event) {
    const bounds = this.joystick.getBoundingClientRect();
    const radius = Math.min(bounds.width, bounds.height) * 0.35;
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    this.touch = joystickDirection(x, y, radius);
    this.joystick.style.setProperty('--stick-x', `${this.touch.x * radius}px`);
    this.joystick.style.setProperty('--stick-y', `${this.touch.y * radius}px`);
  }

  releaseTouch(flush = true) {
    const pointerId = this.pointerId;
    this.pointerId = null;
    this.touch = { x: 0, y: 0 };
    this.joystick?.style.setProperty('--stick-x', '0px');
    this.joystick?.style.setProperty('--stick-y', '0px');
    if (pointerId !== null && this.joystick?.hasPointerCapture(pointerId)) this.joystick.releasePointerCapture(pointerId);
    if (flush) this.clearQueue();
  }

  renderTouch() {
    if (!this.joystick) return;
    this.panel.hidden = !this.touchEnabled;
    this.toggle.setAttribute('aria-pressed', String(this.touchEnabled));
    this.toggle.textContent = `Touch controls: ${this.touchEnabled ? 'on' : 'off'}`;
    this.joystick.setAttribute('aria-disabled', String(!this.canSteer()));
    const autoRun = this.session.state?.phase === 'playing' && this.session.state?.gameId === 'runner' && this.me?.alive;
    this.hint.textContent = this.stunned ? 'Stunned! Keep steering to move when you recover.'
      : this.canMove() ? 'Drag to move. Release to stop.'
      : this.session.connection !== 'connected' ? 'Movement pauses while reconnecting.'
        : autoRun ? 'You run automatically. Use Jump and Duck.'
        : this.session.state?.phase === 'countdown' ? 'Get ready to move.' : 'Movement is off while you spectate or wait.';
  }

  get me() { return this.session.state?.players[this.session.playerId]; }
  get device() { return this.usingPad ? 'gamepad' : this.touchEnabled ? 'touch' : 'keyboard'; }
  get stunned() {
    const state = this.session.state;
    return isPunchGame(state?.gameId) && state.phase === 'playing' && this.session.connection === 'connected' &&
      this.me?.connected && this.me.participating && this.me.alive && this.me.stunnedUntilMs > state.roundElapsedMs;
  }
  // A short stun pauses movement without making a player lift their thumb.
  canSteer() { return this.canMove() || this.stunned; }
  canMove() {
    const state = this.session.state;
    return this.session.connection === 'connected' && canMoveInParty(state?.phase, this.me, state?.gameId, state?.roundElapsedMs);
  }

  finishShape() {
    const state = this.session.state;
    if (state?.gameId === 'pattern' && state.phase === 'playing' && this.canMove()) {
      this.session.send('action', { round: state.round, stroke: this.me.traceIndex, action: 'finish' });
    }
  }

  primaryAction() {
    if (inRopeArena(this.session.state)) this.ropeAction();
    else if (isPunchGame(this.session.state?.gameId)) {
      const input = punchAction(this.session.state, this.me);
      if (input && this.session.connection === 'connected') this.session.send('action', input);
    }
    else {
      const action = { rocket: 'left', runner: this.me?.alive ? 'jump' : 'speed' }[this.session.state?.gameId];
      if (action) this.arcadeAction(action);
    }
  }

  arcadeAction(action) {
    const state = this.session.state;
    if (!inArcade(state) || state.phase !== 'playing' || this.session.connection !== 'connected' ||
        !this.me?.connected || !this.me.participating) return;
    const now = this.arcadeTime(), me = this.visualRunner(this.me);
    if (state.gameId === 'windup' && (action !== 'wind' || !me.alive || now >= WIND_MS || state.gameStage !== 'winding')) return;
    if (state.gameId === 'rocket' && (!me.alive || now >= WIND_MS || state.gameStage !== 'fueling')) return;
    if (state.gameId === 'runner') {
      if (me.alive && (me.duckUntilMs > now ||
          me.jumpedAtMs >= 0 && now - me.jumpedAtMs < RUN_JUMP_MS)) return;
      if (!me.alive && (action !== 'speed' || now - Math.max(me.actionAtMs, this.localShotAt ?? -10000) < SPEED_SHOT_MS)) return;
    }
    if (this.session.send('action', { round: state.round, action })) {
      if (state.gameId === 'runner' && me.alive) this.localRunner = {
        action, at: now, sent: performance.now(), previousJump: this.me.jumpedAtMs, previousDuck: this.me.duckUntilMs,
      };
      if (action === 'speed') this.localShotAt = now;
    }
  }

  arcadeTime() {
    const state = this.session.state;
    return state.roundElapsedMs + (state.phase === 'playing' && this.session.connection === 'connected'
      ? Math.min(100, performance.now() - this.lastSnapshotAt) : 0);
  }

  visualRunner(player) {
    const action = this.localRunner;
    if (player?.id !== this.session.playerId || !action || performance.now() - action.sent >= 300 ||
        player.jumpedAtMs !== action.previousJump || player.duckUntilMs !== action.previousDuck) return player;
    return { ...player, ...(action.action === 'jump' ? { jumpedAtMs: action.at } : { duckUntilMs: action.at + DUCK_MS }) };
  }

  ropeTime() {
    const state = this.session.state;
    const advance = state.phase === 'playing' && this.session.connection === 'connected'
      ? Math.min(120, performance.now() - this.lastSnapshotAt) : 0;
    return Math.min(state.ropeHitMs, state.roundElapsedMs + advance);
  }

  ropeAction() {
    const state = this.session.state, me = this.me;
    if (!inRopeArena(state) || state.phase !== 'playing' || this.session.connection !== 'connected' ||
        !me?.connected || !me.participating) return;
    const now = this.ropeTime();
    const lastJump = this.visualJumpAt(me);
    if (me.alive && lastJump >= 0 && now - lastJump < NEXT_JUMP_MS) return;
    if (!me.alive && me.pulledSwing === state.ropeSwing) return;
    const action = me.alive ? 'jump' : 'pull';
    if (this.session.send('action', { round: state.round, swing: state.ropeSwing, action })) {
      if (me.alive) this.localJump = { at: now, sent: performance.now(), previous: me.jumpedAtMs };
    }
  }

  visualJumpAt(player) {
    const jump = this.localJump;
    if (player.id === this.session.playerId && jump && player.jumpedAtMs === jump.previous &&
        performance.now() - jump.sent < 300) return jump.at;
    return player.jumpedAtMs;
  }
  direction() {
    if (this.padMenu?.()) return { x: 0, y: 0 };
    return normalizeInput({
      x: (this.pad?.x || 0) + this.touch.x + Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) - Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft')),
      y: (this.pad?.y || 0) + this.touch.y + Number(this.keys.has('KeyS') || this.keys.has('ArrowDown')) - Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')),
    });
  }

  pollGamepad() {
    const state = this.session.state;
    if (!state || this.session.connection !== 'connected' || this.blurred || document.hidden ||
        (this.padConnected && document.querySelector?.(':popover-open'))) {
      if (this.pad) this.gamepad.reset();
      this.pad = null;
      return;
    }
    const pad = this.gamepad.poll();
    if (!pad.connected) {
      this.pad = null;
      this.padConnected = false;
      this.usingPad = false;
      return;
    }
    if (!this.padConnected || pad.pressed.size || pad.x || pad.y) this.usingPad = true;
    this.padConnected = true;
    this.pad = pad;
    if (!this.me?.connected) return;
    const { pressed } = pad;
    const dialog = document.querySelector?.('dialog[open]');
    if (dialog) {
      this.pad = null;
      const buttons = dialog.querySelectorAll('button');
      if (pressed.has(1)) dialog.close('cancel');
      else if (pressed.has(0)) dialog.querySelector('button:focus')?.click();
      else if (pressed.has(14) || pressed.has(12)) buttons[0].focus();
      else if (pressed.has(15) || pressed.has(13)) buttons[1].focus();
      return;
    }
    if (!pressed.size) return;
    if (state.phase !== 'playing' || pressed.has(9)) return this.onPadButton?.(pressed);
    if (!this.me.participating) return;
    // Face buttons are edge-triggered, so holding one never produces extra taps.
    if (state.gameId === 'rocket') {
      if (pressed.has(0)) this.arcadeAction('left');
      else if (pressed.has(1)) this.arcadeAction('right');
    } else if (state.gameId === 'runner' && this.me.alive && pressed.has(1)) this.arcadeAction('duck');
    else if (state.gameId === 'windup' && pressed.has(0)) this.arcadeAction('wind');
    else if (state.gameId === 'pattern' && pressed.has(0)) this.finishShape();
    else if (inRopeArena(state) || isPunchGame(state.gameId) || state.gameId === 'runner') {
      if (pressed.has(0)) this.primaryAction();
    } else this.onPadButton?.(pressed);
  }

  clear() {
    this.pad = null;
    this.gamepad.reset();
    this.localJump = null;
    this.localRunner = null;
    this.localShotAt = null;
    this.keys.clear();
    this.releaseTouch(false);
    this.clearQueue();
    this.renderTouch();
  }

  clearQueue() {
    this.pending.length = 0;
    this.accumulator = 0;
    this.predicted = this.me ? this.snapshot() : null;
    this.session.send('clearInputs');
  }

  reconcile() {
    this.lastSnapshotAt = performance.now();
    const me = this.me;
    const movable = Boolean(this.canMove());
    const phase = this.session.state?.phase || '';
    const lobbyMap = phase === 'lobby' ? this.session.state.mapName : undefined;
    const round = this.session.state?.round ?? -1;
    const stroke = me?.traceIndex ?? 0;
    if (this.stroke !== stroke || this.round !== round || this.phase !== phase || this.lobbyMap !== lobbyMap ||
        (this.wasMovable && !movable && !this.stunned) || (this.wasAlive && !me?.alive)) this.clear();
    this.lobbyMap = lobbyMap;
    this.round = round;
    this.stroke = stroke;
    this.phase = phase;
    this.wasMovable = movable;
    this.wasAlive = Boolean(me?.alive);
    this.renderTouch();
    if (!me) { this.clear(); return; }
    this.sequence = Math.max(this.sequence, me.lastInputSeq || 0);
    if (!movable) {
      this.pending.length = 0;
      this.accumulator = 0;
      this.predicted = { x: me.x, y: me.y };
      return;
    }
    // Discard acknowledged commands and replay only local, unacknowledged input.
    // The server consumes at most one command per tick, regardless of send rate.
    this.pending = this.pending.filter((input) => input.seq > me.lastInputSeq);
    let predicted = this.snapshot();
    for (const input of inArcade(this.session.state) ? [] : this.pending) predicted = this.predict(predicted, input, STEP_MS);
    this.correction = this.predicted ? Math.hypot(predicted.x - this.predicted.x, predicted.y - this.predicted.y) : 0;
    this.predicted = predicted;
  }

  update(deltaMs) {
    this.pollGamepad();
    if (!this.canMove()) return;
    if (!this.predicted) this.reconcile();
    // Never replay a large burst after tab suspension or a slow frame.
    this.accumulator += Math.min(deltaMs, 2 * STEP_MS);
    while (this.accumulator >= STEP_MS) {
      this.accumulator -= STEP_MS;
      if (this.pending.length >= 30) { this.clear(); break; }
      const input = { ...this.direction(), seq: ++this.sequence };
      if (this.session.state?.gameId === 'pattern') Object.assign(input, { round: this.round, stroke: this.stroke });
      if (!this.session.send('input', input)) { this.clear(); break; }
      this.pending.push(input);
      if (!inArcade(this.session.state)) this.predicted = this.predict(this.predicted, input, STEP_MS);
    }
  }

  get arena() { return arenaFor(this.session.state); }

  snapshot() {
    const state = this.session.state;
    const { x, y, jumpedAtMs, windUntilMs, vx = 0, vy = 0 } = this.me;
    return { x, y, vx, vy, jumpedAtMs, windUntilMs, now: state.phase === 'lobby' ? state.tick * STEP_MS : state.roundElapsedMs };
  }

  predict(position, input, dtMs) {
    const state = this.session.state;
    if (state.phase === 'lobby') {
      const now = position.now + dtMs;
      return { ...moveVillage(position, input, dtMs, now, state.gateOpen, state.mapName), now };
    }
    if (state.gameId === 'brink') return moveBrink(position, input, dtMs);
    if (state.gameId === 'fuse') return moveFuse(position, input, dtMs, this.arena, state, this.me);
    if (state.gameId === 'heist') return moveHeist(position, input, dtMs, this.arena, state, this.me);
    const move = coopControls[state.gameId]?.move;
    if (move) return move(state, { ...this.me, ...position }, input, dtMs / 1000, this.arena);
    if (state.gameId === 'platform' || state.gameId === 'maze') return movePlatform(position, input, dtMs, this.arena);
    return movePlayer(position, input, dtMs / 1000, this.arena, state.gameId === 'territory' ? PAINT_SPEED : undefined);
  }

  position() {
    if (inArcade(this.session.state)) return this.me;
    if (!this.predicted) return null;
    // Fractional-tick preview responds on the next animation frame, even before
    // the next 30 Hz command is sent. It never changes authoritative outcomes.
    return this.canMove() ? this.predict(this.predicted, this.direction(), this.accumulator) : this.predicted;
  }
}
