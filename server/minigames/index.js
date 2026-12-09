import { createRound, updateRound } from './stay-on-platform.js';
import * as rope from './jump-rope.js';
import * as windup from './wind-up.js';
import * as runner from './dash-duck.js';

import * as pattern from './draw-pattern.js';
import * as rocket from './rocket.js';
import * as maze from './maze.js';
import * as territory from './tile-takeover.js';
import * as bites from './bite-hunt.js';

export const games = { platform: { createRound, updateRound, usesMaps: true }, rope, windup, runner, pattern,
  rocket, maze, territory, bites };
