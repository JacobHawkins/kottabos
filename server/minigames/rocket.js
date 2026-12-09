import { nextFuelSide } from '../../shared/arcade.js';
import { chargeRace } from './charge-race.js';

export const { createRound, act, updateRound } = chargeRace({
  id: 'rocket', name: 'Orbital launch range', charging: 'fueling', racing: 'flight',
  nextAction: nextFuelSide, trackY: (_x, lane) => lane, unit: 'm',
});
