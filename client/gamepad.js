import { normalizeInput } from '../shared/movement.js';

const DEAD_ZONE = 0.2;
const usable = pad => pad?.connected && pad.mapping === 'standard';

export const PAD_LABELS = ['A', 'B', 'X', 'Y', 'LB', 'RB'];
const faceButtons = [0, 1, 2, 3];
const patchButtons = [4, 5, 0];
export function choiceButtons(state, me) {
  return state.gameId === 'patch' && me.alive ? patchButtons : faceButtons;
}

// Poll once per frame. Browsers can expose the same mutable Gamepad object
// across frames, so retain button indices instead of the object itself.
export class GamepadInput {
  constructor(getGamepads = () => globalThis.navigator?.getGamepads?.()) {
    this.getGamepads = getGamepads;
    this.slot = -1;
    this.reset();
  }

  reset() {
    this.previous = null;
    this.blocked = new Set();
    this.waitForCenter = true;
  }

  poll() {
    let pads;
    try { pads = this.getGamepads(); }
    catch { /* Gamepad access can be blocked by browser policy. */ }
    const held = new Set(), pressed = new Set();
    const slot = this.slot < 0 ? pads?.findIndex(usable) : this.slot;
    const pad = pads?.[slot];
    // Report a lost pad before selecting another. Losing a held button must
    // cancel a drag, never complete one on the replacement controller.
    if (!usable(pad) || (this.slot >= 0 && this.id !== pad.id)) {
      this.slot = -1;
      return { connected: false, x: 0, y: 0, pressed, held };
    }
    if (this.slot < 0) {
      this.slot = slot;
      this.id = pad.id;
      this.reset();
    }

    // A press that reveals the pad or survives a scene change must not fire
    // in the new scene. Other buttons are free to act in the meantime.
    pad.buttons.forEach((button, index) => {
      if (!button.pressed) this.blocked.delete(index);
      else if (!this.previous) this.blocked.add(index);
      else if (!this.blocked.has(index)) {
        held.add(index);
        if (!this.previous.has(index)) pressed.add(index);
      }
    });
    this.previous = held;

    const [sx, sy] = pad.axes;
    const distance = Math.hypot(sx, sy);
    if (distance <= DEAD_ZONE) this.waitForCenter = false;
    const direction = normalizeInput({
      x: Number(held.has(15)) - Number(held.has(14)),
      y: Number(held.has(13)) - Number(held.has(12)),
    });
    if (!direction.x && !direction.y && !this.waitForCenter && Number.isFinite(distance) && distance > DEAD_ZONE) {
      const strength = Math.min(1, (distance - DEAD_ZONE) / (1 - DEAD_ZONE));
      direction.x = sx / distance * strength;
      direction.y = sy / distance * strength;
    }
    return { connected: true, ...direction, pressed, held };
  }
}
