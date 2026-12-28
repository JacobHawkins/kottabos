import { BOAT_NAMES } from '../shared/ferry.js';
import { FRUITS } from '../shared/echo.js';
import { PAD_LABELS } from './gamepad.js';
import { PATCHES } from '../shared/patch.js';
import { ROOMS } from '../shared/stack.js';
import { GHOST_ROUND_MS } from '../shared/ghosts.js';

// Each row pairs the actual input with its effect. The handbook adds a tip
// to the short version that the party sees during the intro.
function guides(device) {
  const touch = device === 'touch', pad = device === 'gamepad';
  const press = touch ? 'Tap' : 'Click';
  const arrows = { '←': 'Left arrow', '→': 'Right arrow', '↑': 'Up arrow', '↓': 'Down arrow' };
  const keys = (...names) => ({ type: 'keys', names, label: names.map(key => arrows[key] ?? key).join(' or ') });
  const buttons = (...names) => ({ type: 'buttons', names, label: press + ' ' + names.join(' or ') });
  const controller = (...names) => ({ type: 'gamepad', names, label: names.join(' or ') });
  const action = (button, ...shortcuts) => pad ? controller('A') : touch ? buttons(button) : keys(...shortcuts);
  const choices = names => pad ? controller(...PAD_LABELS.slice(0, names.length))
    : touch ? buttons(...names) : keys(...names.map((_, i) => String(i + 1)));
  const move = pad ? controller('Left stick', 'D-pad') : touch ? { type: 'stick', label: 'Drag the joystick' }
    : { type: 'move', label: 'WASD or arrow keys' };
  const board = pad ? controller('Aim + A') : { type: 'board', label: press + ' the board' };
  const punch = [action('Punch', 'Space'), 'Punch the closest rival in reach. Stun them for 0.8 seconds. Recharge in 2 seconds.'];
  const rocks = [board, 'Throw a rock at a rival.', 'Once out'];
  const boats = choices(BOAT_NAMES);
  const fruit = choices(FRUITS);
  const command = (name, index) => pad ? controller(PAD_LABELS[index]) : touch ? buttons(name)
    : keys(['Space', 'E', 'Q', 'R'][index], String(index + 1));
  const games = {
    platform: {
      goal: 'Be the last player on the platform.',
      steps: [
        [move, 'Keep moving. Each tile falls 1.8 seconds after the first step.'],
        punch,
        [board, 'Throw a rock to knock rivals along the arrow.', 'Once out'],
      ],
      tip: 'Leaving a tile won’t reset its timer. Watch the shrinking bars and dodge the marked rock impacts.',
    },
    rope: {
      goal: 'Be the last jumper. Three misses put you out.',
      steps: [
        [action('Jump', 'Space'), 'Jump once when JUMP! lights up.'],
        [action('Boost', 'Space'), 'Speed up the wheel once per pass.', 'Once out'],
      ],
      tip: 'Watch the center bar. You want to be in the air as the symbol crosses the bottom marker.',
    },
    windup: {
      goal: 'Make your toy travel the farthest.',
      steps: [[pad ? controller('A') : buttons('Wind!'), (pad ? 'Press' : press) + ' repeatedly for 10 seconds. Only this button counts.']],
      tip: 'Each wind adds 10 cm. Your toy races on its own when time runs out.',
    },
    runner: {
      goal: 'Last runner wins. Obstacles get faster. Three hits put you out.',
      steps: [
        [action('Jump', 'W', '↑'), 'Jump orange hurdles in the bright zone.'],
        [pad ? controller('B') : action('Duck', 'S', '↓'), 'Duck under purple bars.'],
        [action('Speed up', 'Enter'), pad ? 'Aim with the left stick to speed up a rival’s obstacles.'
          : touch ? 'Aim with the joystick to speed up a rival’s obstacles.'
          : 'Aim with WASD to speed up a rival’s obstacles.', 'Once out'],
      ],
      tip: 'You run automatically. Act before obstacles reach the white line at your feet.',
    },
    pattern: {
      goal: 'Trace three shapes accurately. Finish fast for +1 per two seconds left.',
      steps: [
        [move, 'Follow the outline back to the gold dot. You get 15 seconds.'],
        [action('Finish shape', 'Enter'), 'Submit early. Speed points need 90% coverage and 70% accuracy.'],
      ],
      tip: 'A large closed shape of your own can add a creativity point to your average accuracy.',
    },
    rocket: {
      goal: 'Fuel your rocket for 10 seconds to fly the farthest.',
      steps: [
        [action('Left', 'A', '←'), pad ? 'Start with the bottom face button to add fuel.' : 'Start here to add fuel.'],
        [pad ? controller('B') : action('Right', 'D', '→'), pad ? 'Press the right face button next. Keep alternating A and B.' : 'Add more fuel. Keep alternating left and right.'],
      ],
      tip: 'Follow the highlighted button. Each correct press adds 10 meters to your flight.',
    },
    maze: {
      goal: 'Race to the flag before anyone else.',
      steps: [
        [move, 'Follow the bridges. A fall costs one second.'],
        [pad ? controller('View') : buttons('Give up'), 'Stop racing and rank below active racers.'],
        [board, 'Throw a rock at a racer.', 'After finishing or giving up'],
      ],
      tip: 'If you run out of time after 45 seconds, your best progress along the course counts.',
    },
    territory: {
      goal: 'Own the most tiles after 35 seconds.',
      steps: [[move, 'Run over tiles to paint them. Cross dry paint alone to steal it.'], punch],
      tip: 'Fresh paint is safe for 0.8 seconds. If you share a tile, its owner keeps it.',
    },
    bites: {
      goal: 'Collect the most points in 35 seconds.',
      steps: [[move, 'Catch fireflies for 7 points, berries for 3 and crumbs for 1.'], punch],
      tip: 'Food reappears around the meadow. Keep moving between pickups.',
    },
    brink: {
      goal: 'Be the last player on the shrinking ice.',
      steps: [
        [move, 'Build speed to bump rivals off the edge. Steer back toward the center.'],
        rocks,
      ],
      tip: 'The court shrinks every eight seconds. Leave the flashing band before the edge moves.',
    },
    fuse: {
      goal: 'Be the last player with a heart left.',
      steps: [
        [move, 'Run into a rival to pass the firecracker. Holding it at zero costs a heart.'],
        pad ? [controller('Hold A'), 'Aim with the stick. Hold A, drag and release to blow a gust.', 'Once out']
          : [{ type: 'drag', label: 'Drag across the board' }, 'Blow players along your path.', 'Once out'],
      ],
      tip: 'You run faster with the firecracker and get a short shield after passing it.',
    },
    ferry: {
      goal: 'Survive each crossing. The busiest boat sinks.',
      steps: [
        [boats, 'Pick Sun, Moon or Star. Switch in secret until the bell.'],
        [boats, 'Add a ghost before the last two seconds.', 'Once out'],
      ],
      tip: 'A sinking boat costs one heart. In a tie, the wave sinks the first tied boat it reaches.',
    },
    heist: {
      goal: 'Bank the most treasure in 45 seconds.',
      steps: [
        [move, 'Collect gems and return to the bottom dock. Hide from the beam behind cover.'],
        [choices(['Left', 'Bottom', 'Right']), 'Turn a mirror to redirect the beam.', 'Once out'],
      ],
      tip: 'Heavy bags slow you down. The beam spills your bag and costs a heart, but banked gems stay safe.',
    },
    stack: {
      goal: 'Build the tallest tower in ten drops.',
      steps: [
        [action('Drop', 'Space'), 'Drop the room when the gold diamond lines up with your roof.'],
        [choices(ROOMS.map(room => room.name)), 'Vote for the next room.', 'Once out'],
      ],
      tip: 'A miss or timeout costs one heart. Centered landings break ties.',
    },
    echo: {
      goal: 'Survive the most verses by repeating each tune.',
      steps: [
        [fruit, pad ? 'Repeat the buttons above the lit trees in order. Skip hollow fruit.' : 'Repeat the lit fruit in order. Skip hollow fruit.'],
        [fruit, 'Choose a ghost fruit on your turn.', 'Once out'],
      ],
      tip: 'Read the trees from left to right. You have two hearts and lose one for each missed verse.',
    },
    dive: {
      goal: 'Bank the most pearls over six dives.',
      steps: [
        [action('Surface', 'Space'), 'You dive automatically. When the shark appears, swim up! Reach the surface before its jaws snap.'],
      ],
      tip: 'Deeper pearls pay more but take longer to bring back. A bite costs only this haul. Everyone plays all six dives.',
    },
    patch: {
      goal: 'Fit the most patches in eight tries.',
      steps: [
        [pad ? controller('LB', 'RB') : touch ? buttons('Turn left', 'Turn right') : keys('←', '→'), 'Rotate the patch to match the hole.'],
        [action('Stitch', 'Enter'), 'Stitch the patch in place.'],
        [choices(PATCHES.map(patch => patch.name)), 'Vote for the next pattern.', 'Once out'],
      ],
      tip: 'A wrong fit or timeout costs one of your three hearts.',
    },
    safari: {
      goal: 'Score the most points with eight photos in 40 seconds.',
      steps: [
        [action('Snap', 'Space'), 'Photograph every animal in the frame. The gold strip doubles points.'],
        [action('Whistle', 'Space'), 'Call a rare bird for the others.', 'Out of film'],
      ],
      tip: 'Zebras score 2, gazelles 3, lions 5 and birds 7.',
    },
    ghosts: {
      goal: `Catch every ghost in ${GHOST_ROUND_MS / 1000} seconds. Each escape costs a team life.`,
      steps: [[move, 'Pair up. Get close to freeze a ghost. A teammate stays in its ring until it fills. Beat the red countdown!']],
      tip: 'Freezing a ghost won’t stop its countdown. Gather at the crown for the final catch. Run out of lives or time and everyone scores zero.',
    },
    switches: {
      goal: 'Power seven circuits together in 30 seconds.',
      steps: [[move, 'Split up across the gold switches. Stay on them together until the rings fill.']],
      tip: 'A check mark means someone has that switch. Find an empty one. Stepping off too soon resets the charge.',
    },
    bakery: {
      goal: 'Serve five buns per teammate in 36 seconds.',
      steps: [[move, 'Bakers carry dough from the left to the oven. Servers take hot buns from the rack to the right counter.']],
      tip: 'Step inside the rings to collect and deliver. Buns bake in 1.5 seconds. Anyone can take the next bun.',
    },
    meteors: {
      goal: 'Protect the crystal through nine meteor waves.',
      steps: [[move, 'Spread out. Step into a meteor’s path to block it with your shield before it hits the crystal.']],
      tip: 'You can block as many as you like. Watch for extra meteors every third wave. Each miss costs one team life.',
    },
    moving: {
      goal: 'Get every piece from the truck to its matching rug in 60 seconds.',
      steps: [
        [move, 'Walk together. Stand still to let your partner pivot around you.'],
        [command('Grab', 0), 'Grab or drop a free handle. Fill every handle to lift.'],
        [command('Turn', 1), 'Turn a quarter turn to fit through the door.'],
      ],
      tip: 'Big tables need extra hands. Take care with glass. Three bumps send the cabinet back to the truck.',
    },
    critters: {
      goal: 'Recover five stolen treasures in 60 seconds. Three wrong arrests end the hunt.',
      steps: [
        [command('Share', 0), 'Add your private clue to the board. Match animal, hat and item.'],
        [command('Next', 1), pad ? 'Cycle suspects or use the D-pad.' : 'Cycle suspects or pick one on the board.'],
        [command('Mark', 2), 'Point out a suspect to your team.'],
        [command('Arrest', 3), 'Vote for the highlighted suspect. Everyone must agree.'],
      ],
      tip: 'Clues starting with “No” rule out a trait. Each detective can change their vote until everyone agrees.',
    },
    pantry: {
      goal: 'Bank the treasure and get everyone to the exit before time runs out.',
      steps: [
        [move, 'Dodge the fire. Bring loot to the bottom exit.'],
        [command('Ring', 0), 'Ring a bell. A friend presses Loot by the opposite chest. Swap ringers next time.'],
        [command('Rescue', 0), 'Free a friend beside the cage.'],
      ],
      tip: 'Start on opposite sides. Run down as soon as you ring. Treasure slows your escape.',
    },
    railway: {
      goal: 'Deliver five routes before the third crash. Every train must arrive.',
      steps: [
        [command('Switch', 0), 'Point your lever at the matching heart or gem. Watch for a second stop.'],
        [command('Stop', 1), 'Signal a stop when the crossing warning appears. The train restarts itself.'],
        [command('Flag', 2), 'Flag a switch for another dispatcher to check.'],
      ],
      tip: 'The first switch rotates between trips. At the transfer stop, follow the second symbol for the rest of the line.',
    },
    knight: {
      goal: 'March every knight to the castle in 60 seconds.',
      steps: [
        [command('First limb', 0), 'Use your highlighted limb. Alternate feet. Step together only at a pit.'],
        [command('Second limb', 1), 'If assigned two limbs, use this for the second. Block arrows and chop trees.'],
      ],
      tip: 'Lift gates with both arms. Wait for your own cue to keep your balance on narrow bridges.',
    },
    gap: {
      goal: 'Get every runner home before time or shared lives run out.',
      steps: [
        [command('Jump', 0), 'Jump when JUMP! lights up in your top lane.'],
        [command('Bridge', 1), 'When BRIDGE! lights below, give the next runner a landing.'],
      ],
      tip: 'Bridges fade. Look for the second cue right after your jump, especially on consecutive gaps.',
    },
    flock: {
      goal: 'Pen five flocks before the farmer comes back in 60 seconds.',
      steps: [
        [move, 'One shepherd stands on the key to keep the gate open. Others lead sheep inside.'],
        [command('Whistle', 0), 'Call up to two nearby sheep. Wake sleepers and calm rams before they charge.'],
      ],
      tip: 'Walk through the gate with your flock. The next pen opens on the other side. Approach gently to avoid scattering sheep.',
    },
    sender: {
      goal: 'Return eight shots to the guardian in 90 seconds. Keep the team alive!',
      steps: [
        [command('Shield', 0), 'Shield on your green cue. Pass between different defenders to charge a return.'],
        [move, 'Dodge fist shockwaves sideways. Stand by a fallen friend to revive them.'],
      ],
      tip: 'You have two hearts. Shots speed up after five hits. The final shot needs up to six different defenders.',
    },
  };
  // A fresh room snapshot arrives 20 times per second, but the accessible
  // description is constant for a given game and device.
  for (const guide of Object.values(games)) {
    const steps = guide.steps.map(([input, action, when]) =>
      (when ? when + '. ' : '') + input.label + (input.label.endsWith('!') ? ' ' : '. ') + action);
    guide.description = [guide.goal, ...steps].join(' ');
  }
  return games;
}

const keyboardGuides = guides('keyboard');
const touchGuides = guides('touch');
const gamepadGuides = guides('gamepad');

export function gameGuide(id, device) {
  if (device === 'gamepad') return gamepadGuides[id];
  return (device === 'touch' || device === true ? touchGuides : keyboardGuides)[id];
}

export function guideDescription(id, device) {
  return gameGuide(id, device).description;
}

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function drawInput({ type, label, names }) {
  const input = element('dt', 'guide-input guide-' + type);
  input.setAttribute('role', 'img');
  input.setAttribute('aria-label', label);
  if (type === 'move') {
    for (const group of ['WASD', '↑←↓→']) {
      if (input.childElementCount) input.append('or');
      const cluster = element('span', 'guide-cluster');
      for (const key of group) cluster.append(element('kbd', '', key));
      input.append(cluster);
    }
  } else if (type === 'stick') {
    input.append(element('span', 'guide-joystick'), 'Drag');
  } else if (type === 'board' || type === 'drag') {
    input.append(element('span', 'guide-target', type === 'drag' ? '↗' : '◎'), label);
  } else {
    names.forEach((name, index) => {
      if (type === 'keys' && names.length === 2 && index === 1) input.append('or');
      const accent = names.length === 1 && ['Wind!', 'Boost', 'Jump', 'Speed up', 'Left'].includes(name);
      input.append(element('kbd', accent ? 'guide-primary' : '', name));
    });
  }
  return input;
}

export function renderGuide(container, id, device, handbook = false) {
  const { goal, steps, tip } = gameGuide(id, device);
  const objective = element('div', 'guide-goal');
  objective.append(element('span', 'eyebrow', 'Goal'), goal);
  const list = element('dl', 'guide-steps');
  for (const [input, action, when] of steps) {
    const effect = element('dd', 'guide-effect', action);
    if (when) effect.prepend(element('span', 'eyebrow', when));
    list.append(drawInput(input), effect);
  }
  container.replaceChildren(objective, list);
  if (handbook) container.append(element('p', 'guide-tip', tip));
}
