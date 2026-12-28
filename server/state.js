import { schema, t } from '@colyseus/schema';
import { VILLAGE } from '../shared/lobby.js';
import { GameState as CritterCase } from './minigames/critters-state.js';
import { GameState as MovingState } from './minigames/moving-state.js';
import { GameState as PantryState } from './minigames/pantry-state.js';
import { GameState as KnightState } from './minigames/knight-state.js';
import { GameState as Railway } from './minigames/railway-state.js';

export const StackRoom = schema({
  kind: t.uint8(), x: t.int16(), centered: t.boolean(),
}, 'StackRoom');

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
  windUntilMs: t.number().default(0),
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
  film: t.uint8().default(0),
  lastPhoto: t.uint8().default(0),
  haul: t.uint8().default(0),
  diveStatus: t.string().default(''),
  hearts: t.uint8().default(0),
  tower: t.array(StackRoom),
  centered: t.uint8().default(0),
  stackVote: t.int8().default(-1),
  stackResult: t.string().default(''),
  stackDropX: t.int16().default(0),
  patchAngle: t.uint8().default(0),
  patchTarget: t.uint8().default(0),
  patchLocked: t.boolean().default(false),
  patchVote: t.int8().default(-1),
  finishedAtMs: t.number().default(-1),
  hits: t.uint8().default(0),
  actionAtMs: t.number().default(-10000),
  duckUntilMs: t.number().default(0),
  runSpeed: t.number().default(1),
  ferryBoat: t.int8().default(-1),
  echoSurvived: t.uint8().default(0),
  echoCorrect: t.uint8().default(0),
  echoNotes: t.array('uint8'),
  stunnedUntilMs: t.number().default(0),
  immuneUntilMs: t.number().default(0),
  hitAtMs: t.number().default(-10000),
  rockReadyMs: t.number().default(0),
  rockImmuneUntilMs: t.number().default(0),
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
  outcome: t.string(), points: t.number(), gained: t.number(), movement: t.number().default(0),
}, 'Standing');

export const Award = schema({
  id: t.string(), title: t.string(), detail: t.string(), icon: t.string(), recipientIds: t.array('string'),
}, 'Award');

export const PatternAttempt = schema({
  id: t.string(), name: t.string(), color: t.string(), shape: t.string(),
  accuracy: t.uint8(), creative: t.boolean().default(false), speedBonus: t.uint8().default(0), trail: t.array('uint32'),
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

export const EchoState = schema({
  verse: t.uint8().default(0),
  length: t.uint8().default(0),
  note: t.int8().default(-1),
  beat: t.uint8().default(0),
  noteEndsMs: t.number().default(0),
  ghost: t.boolean().default(false),
  keeperId: t.string().default(''),
  ghostPlaced: t.boolean().default(false),
  tune: t.array('uint8'),
}, 'EchoState');

export const DiveState = schema({
  wave: t.uint8(), biteAt: t.number(),
}, 'DiveState');

export const GhostState = schema({
  caught: t.uint8(), total: t.uint8(), required: t.uint8(),
  lives: t.uint8(), lastEscapeMs: t.number().default(-1),
}, 'GhostState');

export const TeamState = schema({
  done: t.uint8().default(0), goal: t.uint8(),
  lives: t.uint8().default(0), heldMs: t.number().default(0), ready: t.uint8().default(0),
}, 'TeamState');

// Colyseus caps each schema at 63 fields. Keep the new session data in
// one stable child, patched only at settings, results and reveal boundaries.
const SessionState = schema({
  sessionFormat: t.string().default('endless'),
  gamePool: t.string().default('all'),
  completedRounds: t.number().default(0),
  teamWins: t.number().default(0),
  awards: t.array(Award),
  ceremonyStep: t.int8().default(-1),
  ceremonyStartedAt: t.number().default(0),
}, 'SessionState');

export const PartyState = schema({
  code: t.string().default(''),
  hostId: t.string().default(''),
  phase: t.string().default('lobby'),
  round: t.number().default(0),
  gameSelection: t.string().default('vote'),
  session: t.ref(SessionState).default(() => new SessionState()),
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
  starPortal: t.string().default(''),
  litStars: t.uint8().default(0),
  litCaps: t.uint8().default(0),
  columns: t.number().default(VILLAGE.columns),
  rows: t.number().default(VILLAGE.rows),
  phaseEndsAt: t.number().default(0),
  roundElapsedMs: t.number().default(0),
  gameStage: t.string().default(''),
  stageEndsMs: t.number().default(0),
  carrierId: t.string().default(''),
  dive: t.ref(DiveState),
  stackFloor: t.uint8().default(0),
  stackRoom: t.uint8().default(0),
  patchIndex: t.uint8().default(0),
  patchKind: t.uint8().default(0),
  gameEndsMs: t.number().default(0),
  cellSize: t.number().default(VILLAGE.tileSize),
  laneCount: t.uint8().default(0),
  ferryBell: t.uint8().default(0),
  waveFromRight: t.boolean().default(false),
  sunkBoat: t.int8().default(-1),
  echo: t.ref(EchoState),
  ghosts: t.ref(GhostState),
  team: t.ref(TeamState),
  critters: t.ref(CritterCase),
  moving: t.ref(MovingState),
  pantry: t.ref(PantryState),
  knight: t.ref(KnightState),
  railway: t.ref(Railway),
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
