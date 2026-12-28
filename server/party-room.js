import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { Room, ServerError } from '@colyseus/core';
import { PartyState, PlayerState, Standing } from './state.js';
import { MAX_PLAYERS, PATCH_HZ, PLAYER_COLORS, STEP_MS } from '../shared/constants.js';
import { normalizeInput } from '../shared/movement.js';
import {
  canChooseColor, canMoveInParty, isCoop, KICK_CODE, DISBAND_CODE, GAME_CHOICES, GAME_SELECTION,
  INTRO_MS, RESULTS_MS, VOTE_MS, LEADERBOARD_INTERVAL, LEADERBOARD_MS,
} from '../shared/party.js';
import { games } from './minigames/index.js';
import { openVillage, placeInLobby, updateVillage } from './lobby.js';
import { winningChoice } from './voting.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const INPUT_QUEUE_LIMIT = 6;
const INPUT_EXPIRY_MS = 250;

function credentialMatches(actual, supplied) {
  const expected = Buffer.from(actual);
  const candidate = Buffer.from(supplied);
  return expected.length === candidate.length && timingSafeEqual(expected, candidate);
}

export function validateName(value) {
  if (typeof value !== 'string') throw new ServerError(400, 'Enter a nickname (1–18 characters).');
  const name = value.trim().replace(/\s+/g, ' ');
  if (name.length < 1 || name.length > 18 || /[\u0000-\u001f\u007f]/u.test(name)) {
    throw new ServerError(400, 'Enter a nickname (1–18 characters).');
  }
  return name;
}

// Capture trusted server configuration, never merge it with client join options.
export function createPartyRoomClass({
  rooms, instanceId, reconnectionSeconds, countdownMs, voteMs = VOTE_MS, introMs = INTRO_MS,
  resultsMs = RESULTS_MS, leaderboardMs = LEADERBOARD_MS, maxRooms = 4, log,
}) {
  return class PartyRoom extends Room {
    onCreate(options) {
      // Check and reserve synchronously so concurrent matchmaking requests
      // cannot exceed the pilot's process-wide room allowance.
      if (rooms.size >= maxRooms) throw new ServerError(503, 'The playtest server is full. Try again later.');
      validateName(options?.name);
      do {
        this.roomId = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
      } while (rooms.has(this.roomId));
      rooms.set(this.roomId, this);
      this.maxClients = MAX_PLAYERS;
      this.setPrivate(true);
      this.seatReservationTimeout = 15;
      this.state = new PartyState({ code: this.roomId });
      this.inputState = new Map();
      this.lastResults = new Map();
      this.recoveryReservations = new Map();
      this.accumulator = 0;
      this.roundGame = null;
      this.awardedRound = 0;
      this.village = openVillage(this.state);
      this.patchRate = 1000 / PATCH_HZ;
      this.maxMessagesPerSecond = 120;
      this.onMessage('gameSelection', (client, value) => {
        if (this.isHost(client) && this.state.phase === 'lobby' && typeof value === 'string' && Object.hasOwn(GAME_SELECTION, value)) {
          this.state.gameSelection = value;
        }
      });
      this.onMessage('start', (client) => this.startSession(client));
      this.onMessage('kick', (client, id) => this.kick(client, id));
      this.onMessage('vote', (client, ballot) => this.vote(client, ballot));
      this.onMessage('color', (client, color) => {
        const player = this.playerFor(client);
        if (!canChooseColor(this.state.phase) || !player?.connected || !PLAYER_COLORS.includes(color)) return;
        if ([...this.state.players.values()].some(p => p.id !== player.id && p.color === color)) {
          client.send('notice', { message: 'Someone has that color. Choose another.' });
          return;
        }
        player.color = color;
      });
      this.onMessage('stop', client => this.endSession(client));
      this.onMessage('continue', (client, round) => {
        if (this.isHost(client) && this.state.phase === 'leaderboard' && round === this.state.round) this.selectNextGame();
      });
      this.onMessage('returnLobby', client => this.returnToLobby(client));
      this.onMessage('disband', client => {
        if (!this.isHost(client) || this.state.phase !== 'final') return;
        // The hosted transport may deliver a generic socket close. Send the
        // terminal event while the players still share an open connection.
        this.broadcast('disbanded');
        return this.disconnect(DISBAND_CODE);
      });
      this.onMessage('skipIntros', (client, value) => {
        if (this.isHost(client) && typeof value === 'boolean') this.state.skipIntros = value;
      });
      this.onMessage('input', (client, input) => this.acceptInput(client, input));
      this.onMessage('action', (client, input) => {
        const accepted = games[this.state.gameId].act?.(this.state, this.playerFor(client), input, this.roundGame);
        if (accepted) this.sendPrivateProgress(client);
      });
      this.onMessage('clearInputs', (client) => this.clearInputs(client.userData?.playerId));
      this.onMessage('identify', (client) => this.sendWelcome(client));
      this.onMessage('ping', (client, data) => {
        if (Number.isFinite(data?.sentAt)) client.send('pong', { sentAt: data.sentAt });
      });
      this.setSimulationInterval((deltaTime) => this.simulate(deltaTime), STEP_MS);
      // Colyseus also cleans abandoned seat reservations; this covers creation
      // requests whose browser disappears before it opens the room socket.
      this.clock.setTimeout(() => {
        if (this.state.players.size === 0) this.disconnect();
      }, 20_000);
      log('created', this.roomId);
    }

    onAuth(client, options) {
      validateName(options?.name);
      // maxClients reserves dropped sockets too; the explicit check protects
      // the application invariant during simultaneous matchmaking requests.
      if (this.state.players.size >= MAX_PLAYERS) throw new ServerError(409, 'This party is full, including reserved seats.');
      return true;
    }

    // Colyseus 0.18's default reconnect check replaces an active socket. Our
    // party contract only resumes reserved seats; it never takes over a player
    // in another tab. Both HTTP resume and automatic socket retry use these
    // public Room methods. A refresh retries until the old socket has dropped.
    checkReconnectionToken(token) {
      if (this.clients.some((client) => client.reconnectionToken === token)) {
        throw new ServerError(409, 'This player is still connected. Close the other tab, then retry.');
      }
      return super.checkReconnectionToken(token);
    }

    hasReservedSeat(sessionId, token) {
      if (token && this.clients.some((client) => client.sessionId === sessionId && client.reconnectionToken === token)) return false;
      return super.hasReservedSeat(sessionId, token);
    }

    onJoin(client, options) {
      const id = randomUUID();
      const usedColors = new Set(Array.from(this.state.players.values(), (player) => player.color));
      const color = PLAYER_COLORS.find((entry) => !usedColors.has(entry));
      const player = new PlayerState({ id, name: validateName(options?.name), color });
      placeInLobby(player, PLAYER_COLORS.indexOf(color));
      // A player can change color or walk away from their original lobby spot.
      // Keep a new arrival visible when someone is already standing on its spawn.
      const occupied = [...this.state.players.values()];
      for (let seat = 0; seat < PLAYER_COLORS.length && occupied.some(p =>
        Math.hypot(p.x - player.x, p.y - player.y) < 30); seat++) placeInLobby(player, seat);
      client.userData = { playerId: id };
      this.state.players.set(id, player);
      this.inputState.set(id, this.freshInputState());
      this.transferHost();
      this.sendWelcome(client);
      log('joined', this.roomId, this.state.players.size);
    }

    onDrop(client, code) {
      if (code === KICK_CODE || code === DISBAND_CODE) return; // Colyseus calls onLeave when no reservation is made.
      const player = this.playerFor(client);
      if (!player) return;
      player.connected = false;
      this.clearInputs(player.id);
      this.transferHost();
      const reservation = this.allowReconnection(client, reconnectionSeconds);
      this.recoveryReservations.set(player.id, { token: client.reconnectionToken, reservation });
      reservation.catch(() => {});
      log('reserved', this.roomId, this.state.players.size);
    }

    onReconnect(client) {
      const player = this.playerFor(client);
      if (!player) return;
      player.connected = true;
      this.recoveryReservations.delete(player.id);
      this.clearInputs(player.id);
      this.transferHost();
      this.sendWelcome(client);
      log('rejoined', this.roomId, this.state.players.size);
    }

    onLeave(client) {
      const id = client.userData?.playerId;
      const departing = this.state.players.get(id);
      if (departing && this.sessionMembers?.has(id)) this.rememberMember(departing);
      this.state.players.delete(id);
      this.lastResults.delete(id);
      this.inputState.delete(id);
      this.recoveryReservations.delete(id);
      this.transferHost();
      log('left', this.roomId, this.state.players.size);
    }

    onDispose() {
      rooms.delete(this.roomId);
      this.inputState?.clear();
      this.recoveryReservations?.clear();
      log('ended', this.roomId);
    }

    playerFor(client) {
      return this.state.players.get(client.userData?.playerId);
    }

    isHost(client) {
      const player = this.playerFor(client);
      return player?.connected && player.id === this.state.hostId;
    }

    kick(client, id) {
      if (!this.isHost(client) || id === this.state.hostId || !this.state.players.has(id)) return;
      const target = this.clients.find(peer => peer.userData?.playerId === id);
      if (target) this.kickClient(target.sessionId, KICK_CODE, 'Removed by the host');
      else this.recoveryReservations.get(id)?.reservation.reject(false);
    }

    sendWelcome(client) {
      client.send('welcome', { playerId: client.userData.playerId, reconnectionSeconds, instanceId });
      const record = this.lastResults.get(client.userData.playerId);
      if (record) client.send('roundRecord', record);
      this.sendPrivateProgress(client);
    }

    // A reserved player can finish the current game but cannot enter the next
    // one until they reconnect. Only the last result is needed for recovery.
    sendRoundRecords(playedAt) {
      const { round, sessionRound, gameId, standings, winnerIds } = this.state;
      // The standings also list departed participants. Remaining seats count
      // even when the whole team earned zero points.
      const coop = isCoop(gameId);
      const participants = standings.filter(row => coop ? this.state.players.has(row.id) : row.points > 0);
      for (const { id, points, place } of participants) {
        const won = winnerIds.includes(id);
        const record = { playerId: id, round, sessionRound, gameId, playedAt, points, place,
          players: participants.length, won, tied: won && !coop && winnerIds.length > 1 };
        this.lastResults.set(id, record);
        this.clients.find(peer => peer.userData?.playerId === id)?.send('roundRecord', record);
      }
    }

    // Restore only the caller's unfinished picks. Everyone sees them at reveal.
    sendPrivateProgress(client) {
      const { phase, gameId, gameStage, round, ferryBell, echo } = this.state;
      if (phase !== 'playing') return;
      if (gameId === 'critters') {
        const mask = this.roundGame.clues.get(client.userData.playerId);
        if (mask) client.send('testimony', { round, caseId: this.state.critters.caseId, mask });
      }
      if (gameId === 'ferry' && gameStage === 'boarding') {
        const boat = this.roundGame.choices.get(client.userData.playerId);
        if (boat !== undefined) client.send('ferryChoice', { round, bell: ferryBell, boat });
      } else if (gameId === 'echo' && gameStage === 'recall') {
        const player = this.playerFor(client);
        if (!player?.participating || !player.alive) return;
        const answer = games.echo.privateAnswer(this.state, player, this.roundGame);
        client.send('echoAnswer', { round, verse: echo.verse, answer });
      }
    }

    // Authenticated HTTP leave covers a dropped WebSocket while HTTP is still
    // reachable. Credentials stay only in this server-private map and request
    // body. Rejecting the documented Deferred follows normal onLeave cleanup.
    releaseWithCredential(token) {
      for (const client of this.clients) {
        if (credentialMatches(client.reconnectionToken, token)) {
          client.leave(4000);
          return true;
        }
      }
      for (const { token: reservedToken, reservation } of this.recoveryReservations.values()) {
        if (credentialMatches(reservedToken, token)) {
          reservation.reject(false);
          return true;
        }
      }
      return false;
    }

    transferHost() {
      // Joining or recovering never displaces a connected host. A drop/leave
      // transfers to the earliest remaining connected seat, without takeback
      // when the previous host returns (including after a browser refresh).
      if (this.state.players.get(this.state.hostId)?.connected) return;
      this.state.hostId = Array.from(this.state.players.values()).find((player) => player.connected)?.id ?? '';
    }

    freshInputState() {
      return { queue: [], latestSeq: 0, windowStart: Date.now(), received: 0 };
    }

    clearInputs(id) {
      this.roundGame?.intent?.delete(id);
      const input = this.inputState.get(id);
      if (!input) return;
      input.queue.length = 0;
      const player = this.state.players.get(id);
      if (player) player.lastInputSeq = input.latestSeq;
    }

    acceptInput(client, data) {
      const player = this.playerFor(client);
      if (!canMoveInParty(this.state.phase, player, this.state.gameId, this.state.roundElapsedMs)) return;
      if (!data || !Number.isSafeInteger(data.seq) || data.seq <= 0 ||
          !Number.isFinite(data.x) || !Number.isFinite(data.y) || Math.abs(data.x) > 1 || Math.abs(data.y) > 1) return;
      if (this.state.phase === 'playing' && this.state.gameId === 'pattern' &&
          (data.round !== this.state.round || data.stroke !== player.traceIndex)) return;
      const input = this.inputState.get(player.id);
      if (data.seq <= input.latestSeq) return;
      const now = Date.now();
      if (now - input.windowStart >= 1000) {
        input.windowStart = now;
        input.received = 0;
      }
      if (++input.received > 90) return;
      input.latestSeq = data.seq;
      if (input.queue.length >= INPUT_QUEUE_LIMIT) input.queue.shift();
      input.queue.push({ ...normalizeInput(data), seq: data.seq, receivedAt: now, stroke: data.stroke });
    }

    connectedCount() {
      return Array.from(this.state.players.values()).filter(p => p.connected).length;
    }

    startSession(client) {
      if (!this.isHost(client) || this.state.phase !== 'lobby') return;
      if (this.connectedCount() < 2) {
        client.send('notice', { message: 'At least two connected players are needed to start.' });
        return;
      }
      this.state.sessionRound = 0;
      this.sessionMembers = new Map();
      for (const p of this.state.players.values()) {
        p.sessionPoints = 0;
        if (p.connected) this.rememberMember(p);
        this.clearInputs(p.id);
      }
      this.selectNextGame();
    }

    selectNextGame() {
      if (this.state.gameSelection === 'vote') {
        this.openVote('gameVote');
        return;
      }
      const index = this.state.gameSelection === 'random' ? randomInt(GAME_CHOICES.length) : this.state.sessionRound % GAME_CHOICES.length;
      this.selectGame(GAME_CHOICES[index]);
    }

    selectGame(gameId) {
      this.nextGame = gameId;
      this.state.phase = 'waiting';
      this.state.phaseEndsAt = 0;
    }

    openVote(phase, duration = voteMs) {
      this.state.phase = phase;
      this.state.phaseEndsAt = Date.now() + duration;
      for (const p of this.state.players.values()) p.vote = '';
    }

    vote(client, ballot) {
      const { phase, round, phaseEndsAt } = this.state;
      const p = this.playerFor(client);
      if (!p?.connected || !ballot || ballot.phase !== phase || ballot.round !== round) return;
      const choices = phase === 'gameVote' ? GAME_CHOICES : phase === 'intro' ? ['skip'] : [];
      if (!choices.includes(ballot.choice)) return;
      if (Date.now() < phaseEndsAt) p.vote = ballot.choice;
      else if (phase === 'gameVote') this.closeGameVote(ballot.choice);
    }

    closeGameVote(firstLateVote = null) {
      // A vote can arrive between the deadline and the next simulation step.
      // Count on-time picks first. Only an empty ballot accepts that vote.
      const game = winningChoice(this.state.players.values(), GAME_CHOICES) ?? firstLateVote;
      if (game) this.selectGame(game);
      else this.state.phaseEndsAt = 0;
    }

    startRound() {
      this.state.gameId = this.nextGame;
      this.state.sessionRound += 1;
      this.state.round += 1;
      this.state.resultText = '';
      this.state.standings.clear();
      this.state.winnerIds.clear();
      for (const entry of this.state.players.values()) {
        entry.roundPoints = 0;
        entry.trail.clear();
        entry.traceDone = false;
        if (entry.connected) this.rememberMember(entry);
        this.clearInputs(entry.id);
      }
      this.state.entities.clear();
      this.state.rocks.clear();
      this.state.patterns.clear();
      this.state.patternGallery.clear();
      this.state.gameStage = '';
      this.state.moving = this.state.critters = this.state.pantry = this.state.knight = undefined;
      this.state.railway = undefined;
      this.state.gameEndsMs = this.state.stageEndsMs = 0;
      this.roundGame = games[this.state.gameId].createRound(this.state);
      this.roundGame.entries = this.roundGame.participantIds.map(id => {
        const { name, color } = this.state.players.get(id);
        return { id, name, color };
      });
      if (this.state.skipIntros) this.beginCountdown();
      else this.openVote('intro', introMs);
    }

    beginCountdown() {
      this.state.phase = 'countdown';
      this.state.phaseEndsAt = Date.now() + countdownMs;
    }

    rememberMember({ id, name, color, sessionPoints }) {
      const previous = this.sessionMembers.get(id)?.previous ?? 0;
      this.sessionMembers.set(id, { id, name, color, points: sessionPoints, previous });
    }

    showLeaderboard(phase, deadline) {
      for (const p of this.state.players.values()) {
        if (this.sessionMembers.has(p.id)) this.rememberMember(p);
        this.clearInputs(p.id);
      }
      const members = [...this.sessionMembers.values()].sort((a, b) => b.points - a.points);
      this.state.standings.clear();
      let place = 1;
      members.forEach((member, i) => {
        if (i && member.points !== members[i - 1].points) place = i + 1;
        const { id, name, color, points, previous } = member;
        this.state.standings.push(new Standing({ id, name, color, points, place, outcome: '', gained: points - previous }));
        member.previous = points;
      });
      this.roundGame = null;
      this.state.phaseEndsAt = deadline;
      this.state.phase = phase;
    }

    endSession(client) {
      if (!this.isHost(client) || ['lobby', 'final'].includes(this.state.phase)) return;
      this.showLeaderboard('final', 0);
      this.sessionMembers = null;
    }

    returnToLobby(client) {
      if (!this.isHost(client) || this.state.phase !== 'final') return;
      this.state.sessionRound = 0;
      this.state.standings.clear();
      this.state.winnerIds.clear();
      this.state.resultText = '';
      this.state.entities.clear();
      this.state.rocks.clear();
      this.state.patterns.clear();
      this.state.patternGallery.clear();
      this.state.gameId = 'platform';
      this.state.phase = 'lobby';
      this.state.phaseEndsAt = 0;
      this.state.roundElapsedMs = 0;
      this.village = openVillage(this.state);
      this.roundGame = null;
      for (const player of this.state.players.values()) {
        player.alive = false;
        player.participating = false;
        placeInLobby(player, PLAYER_COLORS.indexOf(player.color));
        this.clearInputs(player.id);
      }
    }

    publishStandings(result, canceled) {
      if (isCoop(this.state.gameId)) {
        for (const entry of this.roundGame.entries) {
          const points = result.pointsByPlayer[entry.id] ?? 0;
          const team = result.winnerIds.includes(entry.id) ? 'Team win' : 'Team loss';
          const outcome = !this.state.players.has(entry.id) ? 'Left round'
            : canceled ? 'Round canceled' : team + ' · ' + result.metricsByPlayer[entry.id].label;
          this.state.standings.push(new Standing({ ...entry, place: 0, points, outcome }));
        }
        return;
      }
      // Points strictly increase with placement. Sort the actual awards so a
      // post-game role (e.g. throwing rocks after finishing) cannot change rank.
      const rows = this.roundGame.entries.map(entry => {
        const winner = result.winnerIds.includes(entry.id);
        const points = result.pointsByPlayer[entry.id] ?? 0;
        const status = points ? result.metricsByPlayer[entry.id].label : 'Left round';
        const outcome = winner ? (result.winnerIds.length > 1 ? 'Tied winner' : 'Winner')
          + (result.reason === 'ranked' ? ' · ' + status : '') : status;
        return { ...entry, outcome, points };
      }).sort((a, b) => b.points - a.points);
      let place = 1;
      rows.forEach((row, i) => {
        if (i && rows[i - 1].points !== row.points) place = i + 1;
        this.state.standings.push(new Standing({ ...row, place }));
      });
    }

    simulate(deltaTime) {
      const started = performance.now();
      // Bound catch-up after a suspended/overloaded process. Each consumed input
      // still represents exactly one fixed simulation step.
      this.accumulator += Math.min(deltaTime, 5 * STEP_MS);
      while (this.accumulator >= STEP_MS) {
        this.accumulator -= STEP_MS;
        this.step();
      }
      this.state.stepMs = Math.round((performance.now() - started) * 100) / 100;
    }

    step() {
      const now = Date.now();
      this.state.serverTime = now;
      this.state.tick += 1;
      if (this.state.phase === 'results' && now >= this.state.phaseEndsAt) {
        if (this.state.sessionRound % LEADERBOARD_INTERVAL === 0) this.showLeaderboard('leaderboard', now + leaderboardMs);
        else this.selectNextGame();
      }
      if (this.state.phase === 'leaderboard' && now >= this.state.phaseEndsAt) this.selectNextGame();
      if (this.state.phase === 'gameVote' && this.state.phaseEndsAt && now >= this.state.phaseEndsAt) this.closeGameVote();
      if (this.state.phase === 'waiting' && this.connectedCount() >= 2) this.startRound();
      if (this.state.phase === 'intro') {
        const voters = [...this.state.players.values()].filter(p => p.connected);
        if (this.state.skipIntros || now >= this.state.phaseEndsAt || voters.filter(p => p.vote === 'skip').length > voters.length / 2) {
          this.beginCountdown();
        }
      }
      if (this.state.phase === 'countdown' && now >= this.state.phaseEndsAt) {
        this.state.phase = 'playing';
        this.state.phaseEndsAt = 0;
        log('playing', this.roomId, this.state.round);
      }
      if (this.state.phase !== 'playing' && this.state.phase !== 'lobby') return;
      const inputs = new Map();
      for (const [id, input] of this.inputState) {
        const player = this.state.players.get(id);
        while (input.queue.length && now - input.queue[0].receivedAt > INPUT_EXPIRY_MS) {
          player.lastInputSeq = input.queue.shift().seq;
        }
        const command = input.queue.shift();
        if (command) {
          player.lastInputSeq = command.seq;
          if (player.connected) inputs.set(id, command);
        }
      }
      if (this.state.phase === 'lobby') {
        const previous = this.state.mapName;
        updateVillage(this.state, this.village, inputs);
        if (this.state.mapName !== previous) {
          // A queued step intended for a portal should not move the new spawn.
          for (const id of this.state.players.keys()) this.clearInputs(id);
        }
        return;
      }
      const result = games[this.state.gameId].updateRound(this.state, this.roundGame, { dtMs: STEP_MS, inputs });
      if (this.roundGame.dealClues) {
        this.roundGame.dealClues = false;
        for (const client of this.clients) this.sendPrivateProgress(client);
      }
      if (!result || this.awardedRound === this.state.round) return;
      this.awardedRound = this.state.round;
      this.state.phase = 'results';
      this.state.phaseEndsAt = now + resultsMs;
      this.state.resultText = result.resultText;
      this.state.winnerIds.clear();
      this.state.winnerIds.push(...result.winnerIds);
      for (const player of this.state.players.values()) {
        player.roundPoints = result.pointsByPlayer[player.id] ?? 0;
        player.score += player.roundPoints;
        player.sessionPoints += player.roundPoints;
        this.clearInputs(player.id);
      }
      const canceled = result.reason === 'too-few-players';
      this.publishStandings(result, canceled);
      if (!canceled) this.sendRoundRecords(now);
      log('results', this.roomId, this.state.round, result.reason);
    }
  };
}
