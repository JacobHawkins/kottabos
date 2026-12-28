import { schema, t } from '@colyseus/schema';

export const Piece = schema({
  kind: t.string(), room: t.uint8(), hands: t.uint8(),
  x: t.number(), y: t.number(), angle: t.number(),
  bumps: t.uint8().default(0), bumpedAt: t.number().default(-10000),
  turnUntil: t.number().default(0), target: t.number().default(0),
  delivered: t.boolean().default(false), resetAt: t.number().default(0),
}, 'MovingPiece');

export const GameState = schema({ pieces: t.array(Piece) }, 'MovingState');
