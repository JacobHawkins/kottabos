import { windTrackY } from '../../shared/arcade.js';
import { chargeRace } from './charge-race.js';

export const { createRound, act, updateRound } = chargeRace({
  id: 'windup', name: 'Toy racetrack', charging: 'winding', racing: 'racing',
  nextAction: () => 'wind', trackY: windTrackY, unit: 'cm',
});
