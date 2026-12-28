import { schema, t } from '@colyseus/schema';

export const Knight = schema({
  stride: t.uint8().default(0),
  pressed: t.uint8().default(0),
  phase: t.string(),
  start: t.number(),
  due: t.number(),
}, 'Knight');

export const GameState = schema({
  route: t.array('uint8'),
  units: t.array(Knight),
}, 'KnightState');
