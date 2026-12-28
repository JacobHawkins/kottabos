import { schema, t } from '@colyseus/schema';

const Detective = schema({
  id: t.string(), cursor: t.uint8(), mark: t.int8(), vote: t.int8(), shared: t.boolean(),
}, 'Detective');

export const GameState = schema({
  caseId: t.uint8(), evidence: t.uint32(), accused: t.int8(),
  detectives: t.array(Detective), suspects: t.array('uint8'),
}, 'CritterCase');

export function detective(id) {
  return new Detective({ id, cursor: 0, mark: -1, vote: -1, shared: false });
}
