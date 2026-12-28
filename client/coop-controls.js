import * as moving from '../shared/moving.js';
import * as critters from '../shared/critters.js';
import * as pantry from '../shared/pantry.js';
import * as railway from '../shared/railway.js';
import * as knight from '../shared/knight.js';
import * as gap from '../shared/gap.js';
import * as flock from '../shared/flock.js';
import * as sender from '../shared/sender.js';

// Field games with one to four actions. The same rules supply the labels,
// allowed commands and contextual hints for all three input methods.
export const coopControls = { moving, critters, pantry, railway, knight, gap, flock, sender };
export const shortcuts = ['Space', 'KeyE', 'KeyQ', 'KeyR'];
