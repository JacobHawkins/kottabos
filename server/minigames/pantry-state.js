import { schema, t } from '@colyseus/schema';

export const GameState = schema({
  side: t.int8().default(-1), ringer: t.string().default(''), ringAt: t.number().default(-10000),
  first: t.string().default(''), second: t.string().default(''),
}, 'PantryState');
