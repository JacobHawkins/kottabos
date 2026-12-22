import { schema, t } from '@colyseus/schema';
import { VILLAGE } from '../shared/lobby.js';

// The schema builder runs directly in JavaScript: no decorators or compilation.
export const PlayerState = schema({
  id: t.string().default(''),
  name: t.string().default(''),
  color: t.string().default('#ffffff'),
  x: t.number().default(0),
  y: t.number().default(0),
  alive: t.boolean().default(false),
  participating: t.boolean().default(false),
  connected: t.boolean().default(true),
  score: t.number().default(0),
  sessionPoints: t.number().default(0),
  vote: t.string().default(''),
  roundPoints: t.number().default(0),
  lastInputSeq: t.number().default(0),
  ropeDings: t.uint8().default(0),
  jumpedAtMs: t.number().default(-1),
  dingAtMs: t.number().default(-1),
  pulledSwing: t.number().default(0),
  traceIndex: t.uint8().default(0),
  traceDone: t.boolean().default(false),
  traceAccuracy: t.uint8().default(0),
  trail: t.array('uint32'),
  lane: t.number().default(0),
  charge: t.number().default(0),
  distance: t.number().default(0),
  fieldScore: t.uint16().default(0),
  haul: t.uint8().default(0),
  hearts: t.uint8().default(0),
  finishedAtMs: t.number().default(-1),
  hits: t.uint8().default(0),
  actionAtMs: t.number().default(-10000),
  duckUntilMs: t.number().default(0),
  runSpeed: t.number().default(1),
  ferryBoat: t.int8().default(-1),
  stunnedUntilMs: t.number().default(0),
  immuneUntilMs: t.number().default(0),
  hitAtMs: t.number().default(-10000),
  rockReadyMs: t.number().default(0),
  vx: t.number().default(0),
  vy: t.number().default(0),
}, 'PlayerState');

export const EntityState = schema({
  id: t.string().default(''), kind: t.string().default(''), owner: t.string().default(''),
  x: t.number().default(0), y: t.number().default(0),
  due: t.number().default(0), power: t.number().default(0),
}, 'EntityState');

export const Standing = schema({
  id: t.string(), name: t.string(), color: t.string(), place: t.number(),
  outcome: t.string(), points: t.number(),
}, 'Standing');

export const PatternAttempt = schema({
  id: t.string(), name: t.string(), color: t.string(), shape: t.string(),
  accuracy: t.uint8(), creative: t.boolean().default(false), trail: t.array('uint32'),
}, 'PatternAttempt');

export const BallState = schema({
  x: t.number().default(0), y: t.number().default(0),
  vx: t.number().default(0), vy: t.number().default(0),
}, 'BallState');

export const RockState = schema({
  owner: t.string(),
  originX: t.number(), originY: t.number(),
  x: t.number(), y: t.number(), due: t.number(),
}, 'RockState');

export const PartyState = schema({
  code: t.string().default(''),
  hostId: t.string().default(''),
  phase: t.string().default('lobby'),
  round: t.number().default(0),
  gameSelection: t.string().default('vote'),
  skipIntros: t.boolean().default(false),
  patterns: t.array('string'),
  patternIndex: t.uint8().default(0),
  patternGallery: t.array(PatternAttempt),
  sessionRound: t.number().default(0),
  gameId: t.string().default('platform'),
  mapName: t.string().default('Village'),
  ball: t.ref(BallState),
  plates: t.uint8().default(0),
  gateOpen: t.boolean().default(false),
  waterfallLit: t.boolean().default(false),
  pianoNotes: t.uint8().default(0),
  litStars: t.uint8().default(0),
  columns: t.number().default(VILLAGE.columns),
  rows: t.number().default(VILLAGE.rows),
  phaseEndsAt: t.number().default(0),
  roundElapsedMs: t.number().default(0),
  gameStage: t.string().default(''),
  stageEndsMs: t.number().default(0),
  carrierId: t.string().default(''),
  gameEndsMs: t.number().default(0),
  cellSize: t.number().default(VILLAGE.tileSize),
  laneCount: t.uint8().default(0),
  ferryBell: t.uint8().default(0),
  waveFromRight: t.boolean().default(false),
  sunkBoat: t.int8().default(-1),
  entities: t.array(EntityState),
  rocks: t.array(RockState),
  ropeSwing: t.number().default(0),
  ropeStartMs: t.number().default(0),
  ropeHitMs: t.number().default(0),
  ropePulls: t.number().default(0),
  tiles: t.array('uint8'),
  tileGoneAtMs: t.array('number'),
  players: t.map(PlayerState),
  standings: t.array(Standing),
  resultText: t.string().default(''),
  winnerIds: t.array('string'),
  serverTime: t.number().default(0),
  stepMs: t.number().default(0),
  tick: t.number().default(0),
}, 'PartyState');
