import { schema, t } from '@colyseus/schema';

export const Junction = schema({
  id: t.string(), down: t.boolean(), redBelow: t.boolean(), flaggedUntil: t.number().default(0),
}, 'Junction');

export const Train = schema({
  red: t.boolean(), express: t.boolean(), crossing: t.boolean(),
  brake: t.number().default(0), cleared: t.uint8().default(0),
  switches: t.array(Junction),
}, 'Train');

export const GameState = schema({
  trip: t.uint8(), start: t.number(), duration: t.number(), crash: t.int8().default(-1),
  trains: t.array(Train),
}, 'Railway');
