# Architecture and implementation decisions

One authoritative, in-memory Node.js process runs Colyseus parties for 2–12 players. Phaser renders three lobby playgrounds and 30 minigames. HTML and CSS supply the surrounding interface. The [original brief](../PARTY_GAME_PROJECT_BRIEF.md) records the first playable version. The [web/mobile plan](../instructions/NEXT_MILESTONES_WEB_AND_MOBILE.md) covers the production build, cancelable service readiness, touch controls and the free-hosting pilot. See [verification](verification.md) for deployment evidence.

## JavaScript and dependency choices

All project source and configuration are JavaScript ES modules. There are no project TypeScript files, decorators, TypeScript compiler, or TypeScript build step. Colyseus schemas use the documented `schema()` and `t.*` builder, which runs directly in JavaScript. Dependency packages may contain their own TypeScript definitions. See [Colyseus schema documentation](https://docs.colyseus.io/state/schema).

Direct dependencies are pinned in `package.json`; `package-lock.json` pins the resolved dependency graph:

| Package | Pinned version | Purpose |
| --- | --- | --- |
| `@colyseus/core` | 0.18.14 | Rooms, matchmaking, authoritative lifecycle |
| `@colyseus/schema` | 5.0.32 | Shared state serialization |
| `@colyseus/sdk` | 0.18.2 | Browser and test protocol clients |
| `@colyseus/ws-transport` | 0.18.2 | WebSocket transport |
| `phaser` | 4.2.1 | Arena presentation with input handled separately in plain JavaScript |
| `express` | 5.2.1 | Health, party lookup and built public assets |
| `vite` | 8.3.0 | Local development and browser asset bundling |
| `@playwright/test` | 1.63.0 | Browser acceptance tests |

`.node-version` pins Node.js **24.21.0** for deployment. The package engine floor remains 22.12.0; local tests have also run on 22.18.0. See the [official Node release schedule](https://nodejs.org/en/about/previous-releases). Phaser 4.2.1 is identified by its [official release page](https://phaser.io/download/release/v4.2.1); consult the [Phaser documentation](https://docs.phaser.io/) and installed package source when checking APIs. Upgrade the Colyseus packages together after checking their documented compatibility.

## Separation of responsibilities

| Location | Responsibility |
| --- | --- |
| `client/` | Lobby, cancelable joining/recovery, keyboard, touch and controller input, prediction and Phaser presentation |
| `server/app.js` | Shared HTTP/WebSocket services and trusted server configuration |
| `server/production.js` | Built public assets, response headers and explicit missing-route behavior |
| `server/public-guard.js` | HTTP/WebSocket origin checks, request budgets and bounded JSON bodies |
| `server/party-room.js` | Identity, seats, host controls, phase changes, validated inputs, and cumulative scores |
| `server/state.js` | Explicit synchronized schema fields |
| `server/lobby.js` | Lobby spawns and travel, village physics, piano melodies and shared star and mushroom puzzles |
| `server/minigames/` | Game registry, round setup, action validation, hazards, collisions and round outcomes |
| `shared/` | Browser-independent movement, board geometry, timers and game choices |
| `art/` | Editable art and palette sources, excluded from the browser bundle |
| `client/assets/pixel/` | Runtime artwork, font and Brink theme |
| `scripts/dev.js`, `scripts/production.js` | Local development and production startup/shutdown |

Each game in `server/minigames/index.js` supplies `createRound` and `updateRound`. Games with discrete actions supply `act`. The server owns hazards, elimination and the cached outcome. Synchronized positions and deadlines let each client display warnings and animate the action without deciding a result.

`npm start` starts one loopback HTTP server at `127.0.0.1:2567`. Colyseus and Vite module transformation share it. Express serves the HTML directly, styles load through an ordinary link, and Vite uses `appType: 'custom'` with HMR, its WebSocket, and console forwarding disabled. This avoids Vite 8.3's injected browser client attempting a separate hot-reload connection even when HMR is disabled. Filesystem watching still invalidates browser modules for a manual refresh. See the [official Vite server options](https://vite.dev/config/server-options#server-ws). The browser dynamically imports Phaser after joining. Vite bundles the exported PNGs and local audio. Pixelorama is only needed to edit the [source art](art.md).

Clients send sequenced directions, bounded game actions, votes, host requests and diagnostic pings. The server identifies the sender from the authenticated connection. Clients cannot assign positions, hazards, winners, scores or server settings. Start and stop requests require the current host ID.

## Production service and public boundaries

`npm run build` bundles browser assets into `dist/` using a JavaScript Vite configuration. `npm run start:prod` uses `createProductionServer()` and serves `/`, `/assets/*`, `/robots.txt`, intended APIs and the Colyseus routes on one port. It checks for the built HTML at startup and fails with a build instruction if absent. The production process never loads Vite middleware or browser-test tooling. Source files, dependencies, test artifacts and package metadata are outside the public directory. Unknown routes return JSON errors rather than an HTML application fallback. Hashed assets receive long immutable caching; HTML is revalidated. The production responses for public assets include a same-origin Content Security Policy, `nosniff` and no-referrer policy.

The production entry reads `PORT` and binds `0.0.0.0` by default; local development remains on loopback. One service and one instance hold the complete party state. Render terminates public HTTPS and forwards HTTP/WebSockets to the same Node port. The browser passes `window.location.origin` to the SDK; the pinned SDK derives WSS from HTTPS. `PUBLIC_ORIGIN`, or Render's `RENDER_EXTERNAL_URL`, defines the accepted public browser origin. An actual public WSS connection still needs deployment verification. `SIGTERM` and `SIGINT` close the game server; shutdown has a ten-second upper bound. Stopping/redeploying ends parties rather than migrating them.

Production bundling removes the diagnostics markup, simulated-drop control and `window.__partyDebug` registration. The simulated-drop method also checks the build-time development flag. Normal connection/recovery feedback remains visible. Development diagnostics keep their existing frame-rate, RTT, pending-input and listener measurements.

The default pilot limits are four rooms total and twelve connected/reserved players per room. Shared `MAX_PLAYERS` defines the party maximum across admission and client UI; future minigames reuse it. `MAX_ROOMS` is trusted server configuration; creation checks and room registration run synchronously so simultaneous requests cannot bypass it. Per direct socket peer, each minute allows 12 room creations, 240 other matchmaking/leave requests, 240 party lookups and 240 WebSocket upgrades. The limiter keeps at most 2,048 live buckets. It deliberately ignores arbitrary forwarded IP addresses; clients behind a shared family network or hosting proxy may share a budget. These safeguards bound a small playtest, not a general denial-of-service attack. Four rooms times twelve seats is a configured upper bound, not a measured 48-player hosting guarantee.

The pinned Colyseus matchmaking router uses nonstandard HTTP 522 for locked/unavailable rooms. The live hosting proxy replaced that response with HTML, hiding the useful error. The public boundary maps that HTTP status to standard 409 Conflict for matchmaking only, preserving the original JSON protocol code/message. Room admission still uses Colyseus's atomic seat reservation and the application seat check; the response adaptation grants no extra seat. Recheck this compatibility boundary if upgrading Colyseus.

HTTP POST JSON bodies and WebSocket payloads are capped at 4 KiB. The HTTP bound also applies to chunked requests and precedes Colyseus dispatch. Because Colyseus installs matchmaking before Express, the guard wraps the bound HTTP request listeners at startup instead of relying only on Express middleware. Browser HTTP and WebSocket requests with an Origin header must match the configured origin. Originless SDK/health requests remain available. Only the create-party, join-by-code and reconnect matchmaking routes are exposed. Errors do not echo request bodies or recovery credentials. Short room codes remain invitation identifiers, not strong access-control secrets.

The Free Render service configuration and no-spend account checks are documented in [deployment](deployment.md). Free sleep/restarts and workspace quota suspension are accepted pilot limitations. There is no keep-awake job, database, persistent disk or automatic scale-out.

## Simulation and controls

The server advances at 30 fixed simulation steps per second and sends state patches at 20 Hz. Each accepted movement command represents one simulation step. Commands contain a positive increasing safe-integer sequence and finite axes between −1 and 1. Diagonal directions are normalized. Default walking speed is 150 world units per second. Tile Takeover uses 220. Pass the Fuse and Lighthouse Heist adjust speed based on what a player carries. Brink accelerates toward a running velocity and permits players to cross the edge.

The input queue holds at most six commands. The server drops commands more than 250 ms old, rejects duplicate/out-of-order sequences, and accepts at most 90 input messages per player per second. An overall 120-message-per-second connection limit and 4 KiB WebSocket payload limit provide additional bounds. A disconnect clears queued input. Momentum, impacts and hazards still affect disconnected participants. No client timestamp or claimed elapsed time can increase movement speed.

Prediction starts with the authoritative position, velocity and spring timestamp. The client drops acknowledged inputs and replays pending directions through the same movement functions as the server. A fractional-tick preview responds on the next animation frame. Remote characters interpolate between recent snapshots with a 100 ms display delay. Player collisions, ball kicks and rock hits are resolved only on the server. Reconciliation can visibly correct a prediction after contact.

Each simulation callback processes at most five catch-up steps after a long process stall. Severe stalls can make simulation time advance more slowly than wall time; recovery from a suspended or overloaded host is a limitation of this prototype. Diagnostic measurements distinguish client frame rate, network round trip, connection state, and server simulation callback cost.

The phone control is one fixed thumb joystick using Pointer Events and pointer capture. A 12% dead zone prevents tiny accidental drags; movement strength scales with distance and clamps to the shared maximum. Keyboard and touch directions combine through the same normalization, sequencing, prediction and server-validation path, so using both does not increase maximum speed. The first captured pointer owns the drag; an extra finger cannot replace it. Release, cancellation and lost capture clear touch movement. Disconnect, elimination, phase/round transitions, blur, page hide, visibility loss and resize clear all input sources. A stored touch-control toggle supports hybrid devices when capability detection is insufficient.

The joystick, Punch button and gust aiming surface capture touch gestures during play. The rest of the page retains normal scrolling and zoom. CSS adapts the arena, roster and controls for portrait and short landscape viewports, includes safe-area padding, and uses larger form/button targets. Fullscreen and orientation locking are optional. Emulation cannot establish physical Android Chrome or iPhone Safari behavior under screen lock, app suspension or network switching.

`client/gamepad.js` reads the first standard gamepad once per animation frame, keeping that slot until disconnect. A radial 20% dead zone filters stick drift. The D-pad takes priority over the stick. Movement combines with keyboard and touch before normalization. Single presses use the same action checks and messages as the other inputs. Stick aiming also feeds the rock crosshair and gust preview. The client ignores held buttons and waits for the stick to center when activating, resuming or changing scenes. Losing the controller cancels a drag. Missing or blocked Gamepad API access leaves the other inputs available.

## Village and character rendering

The title and lobby use the same animated details from `client/village-scenery.js`. The title draws them at the village's native resolution without loading Phaser. Its canvas timer stops when the title or tab is hidden or reduced motion is active. The lobby scales the complete 3:2 view to the desktop space available, stacking the roster below the party controls on narrower screens. During diagonal walks, the sprite keeps its facing axis until one direction clearly dominates. The renderer accumulates small displacements and times each stride from movement onset. In the lobby it checks the held input direction before animating local steps so reconciliation cannot turn a stationary player around. Resting adventurers face the viewer and alternate breathing frames.

On desktop, `client/game.js` compares the logical canvas and window aspect ratios when the game or available space changes. CSS moves keyboard and mouse controls beneath wide boards in taller windows and uses a single side column otherwise. The joystick keeps side space on desktop. Phaser fits the same world coordinates to the resulting stage.

The village is a 16 × 10 grid of 48-unit cells. `shared/lobby.js` supplies collision rectangles and coordinates for both sides. Characters slide along houses, gate posts and the closed gate. The southern springs launch players north for 450 ms with horizontal steering. The server measures jumps against the room tick because round time is stopped in the lobby.

The server gives the ball an impulse on contact, applies drag and reflects its velocity off solid faces. A ball stranded against scenery returns to the middle after three seconds. A player or ball on each pressure plate opens the north gate for six seconds. It stays open while the enclosure is occupied, including by a reserved character. The current ball position and velocity, plate occupancy, gate state and spring times travel in ordinary room snapshots. A new lobby resets the playground.

When the ball crosses the open gate, `waterfallLit` stays true until a connected player touches the southern waterfall. The server switches `mapName` to Starfall Observatory and repositions all seats, including reservations. The scene keeps its dimensions and controls. `shared/lobby.js` supplies portal geometry and landing offsets for movement and prediction. The server publishes occupied piano keys and collected stars as bit masks. The client sounds newly pressed notes through the existing volume and mute controls. Completing the constellation sets off a six-second meteor shower before the stars reset. The current map and progress survive a refresh and late arrivals see the same state.

The numbered piano plaques and the server use the same two melodies from `shared/lobby.js`. The server remembers up to four key presses per player and for the whole party. Only a new step onto a key adds a note. Simultaneous presses on distinct keys clear the shared sequence while individual players can still finish their own tunes. The latest completed melody sets `starPortal` to the Village or Glowcap Grove. Someone already inside its radius must step out and back in to trigger travel.

In Glowcap Grove, entering a wind flower sets `windUntilMs` on the room clock. Shared movement doubles that player's speed for 1.8 seconds. The `litCaps` mask tracks mushrooms visited by connected players. Completing the set starts an eight-second firefly display before the puzzle resets. The star arch always leads to the observatory. Each trip clears queued movement, boosts and puzzle state, preserves party seats and scores, and keeps the waterfall unlocked on a trip home. The client releases the joystick and waits for a fresh key press or drag on arrival so a held direction cannot carry a player straight into the return arch. Returning from a session starts a fresh village.

The server assigns each joining seat an unused color. A player can claim an available color when gathering or during the game ballot. The server checks every active and reserved seat when processing that request. The seat color selects one of 16 adventurers in the [character sheet](art.md). The same index drives the CSS portrait and Phaser frame. Tile Takeover uses the owner’s color on each painted tile. The pale ring and YOU label identify the local player. The colored base marks the predicted or interpolated point used for contact.

`client/crew.js` chooses a 24 × 24 frame using facing, motion and the current action. The feet at (12, 22) align with the world position. Phaser uses nearest-neighbor sampling and rounds display coordinates. The village background is a prepainted image with animated details. `client/platform-view.js` caches the floor and repaints it when a fracture stage, tile state, size or map changes. The shared field surface caches pixel scenery separately from live markers. Reduced-motion preferences quiet decorative loops. Draw the Pattern uses an ink marker so the stroke stays visible.

The countdown and playing phases use the viewport for the game. The lobby sidebar and footer disappear while connection status, Leave, game information and touch controls remain accessible. Intermissions replace the arena with a ballot, instructions or round standings. A ResizeObserver refreshes Phaser FIT scaling when the game container changes size. This keeps logical arena and movement coordinates independent of the display.

## Stay on the Platform

Every round uses the same 16 × 10 Courtyard, with 160 tiles measuring 64 units per side. The twelve starting spots sit on tile centers around the inset perimeter in opposite pairs. A living participant's center activates each safe tile they occupy. Starting tiles activate on the first playing update at elapsed time zero, after countdown. A tile warns for 1.8 seconds, then falls permanently for that round. Leaving, returning or sharing never extends its deadline. Untouched tiles stay safe indefinitely. Tile states are 0 safe, 1 warning and 2 gone. The aligned `tileGoneAtMs` array stores elapsed-round expiry times and drives shrinking warning bars.

Each step activates occupied starting tiles, applies movement and any decaying knockback, activates newly occupied destination tiles, expires due warnings and evaluates all falls together. A move off a tile during its expiry step escapes. Disconnected living participants activate tiles and remain vulnerable. The perimeter stays solid and players may share tiles. Eliminated players and spectators cannot trigger tiles.

Living players use the same server-validated punch as Tile Takeover and Bite Hunt. A stun suspends steering while floor deadlines and knockback continue. After a fall, the player switches to rock aiming immediately. `rockImmuneUntilMs` only protects from another rock. Punch protection uses `immuneUntilMs` independently.

## Brink

Brink starts everyone the same distance from the edge of a 9 × 9 court. Tiles stay intact. `shared/brink.js` calculates the same square boundary for warnings, targeting and server elimination. Each eight-second cycle gives five seconds of normal play, two seconds of warning and a one-second contraction of 48 units on every side. The sixth contraction closes the court completely.

Players accelerate toward their chosen direction at 740 units per second squared, with a running speed of 205 units per second. Releasing input brakes the runner. The server computes all pairwise contacts from the same positions and velocities, then applies the combined changes with a speed cap of 390. A hard hit allows 280 ms of recovery before another hard contact. Players retain steering control. A character reaching or crossing the current boundary falls even if disconnected.

## Rock throws

Eliminated players in Brink and Stay on the Platform, plus finishers and withdrawals in Lantern Run, can click or tap the arena, or move a reticle with WASD or arrows and press Enter. The canvas accepts completed taps separately from the joystick and leaves scrolling available. The server validates the current round, playing phase, connected identity, throwing role, cooldown and target coordinates. The client echoes the synchronized `rockReadyMs` deadline in `ready`. This changes when the player starts throwing and after each throw, so a duplicate packet cannot trigger a later shot. The room's `round` counter keeps increasing across sessions even when `sessionRound` restarts at zero.

The server chooses a random origin outside the court and publishes the origin, target, owner and impact deadline. At 850 ms the server applies one impulse along the incoming direction to living players within 36 units. Impact effects remain visible for 300 ms. Each thrower has a 4.5-second cooldown. A hit grants 1.6 seconds of rock immunity. Rejoining restores projectiles, velocity and deadlines.

## Free-for-all scoring

`server/minigames/scoring.js` gives each eligible player one point plus the number of opponents with a strictly lower ranking value. Ties share the same award, even at the bottom. All ties for last earn one point.
- Survival games rank by elimination time, with survivors above everyone who fell. Jump Wheel uses the exact contact deadline, so simultaneous misses share a rank even during catch-up.
- Other games supply distance, tile count, bite total, course performance or drawing score. Spectators and players who leave the party are excluded. Reserved participants still count.

The room awards the cached outcome once per round.

## Jump Wheel

Eight evenly spaced symbols rotate clockwise. Each contact deadline advances the wheel by one eighth of a turn. The server evaluates the shared 480 ms jump arc when the next symbol reaches the bottom marker. A third miss eliminates a jumper. Each eliminated participant may boost once per interval. The first interval lasts 1.8 seconds. Natural acceleration shortens each interval by 28 ms per elapsed second down to 100 ms. Each boost multiplies future intervals by 0.9, with a 40 ms minimum. Published contact deadlines stay fixed.

`client/jump-cue.js` opens the local jump prompt 390 ms before contact and closes it with 90 ms left. It accounts for snapshot and input travel using up to 200 ms of round-trip latency. The wheel, button and chime share one signal. The guide hides for spectators and boosters and suppresses repeat jumps during the local jump arc. The server still judges each contact.

## Party rotation and standings

`GAME_CATEGORIES` in `shared/party.js` groups 18 free-for-all games and twelve co-op games. The guide and ballot show Co-op first. The flat `MINIGAMES` and `GAME_CHOICES` exports keep the first 22 games in their original order, then append Moving Day through Return to Sender. The ballot uses three columns on portrait phones and six on short landscape phones. D-pad navigation uses the nearest rendered row. Category labels are never valid votes.

The lobby host chooses a format (5, 10, 15 or unlimited rounds), a pool (all, competitive or co-op) and a selection method. The server validates each value against the shared definitions. The original defaults are Endless, all games and party vote. The room keeps settings through recovery, host transfer, replay and return to the lobby. The host can also toggle instruction skipping mid-session.

The room freezes the pool at session start. Sequential indexes into the pool using the number of completed rounds. Shuffle uses the existing `random` key and draws without replacement, excluding the previous game on a fresh bag’s first draw. Voting allows intentional repeats. Each connected player can replace a vote for an eligible game during the five-second ballot. The highest count wins with a uniform draw among tied leaders. With no votes, the room stays in `gameVote` with `phaseEndsAt` zero. The first valid vote then locks in the game immediately. Between the deadline and the next simulation tick, the server resolves on-time votes first.

The room waits for two connected players before it captures participants and opens the 24-second instruction screen. Connected party members can each vote to skip. A strict majority, the host’s skip setting or the deadline opens the three-second countdown. Every ballot carries its phase and round. Disconnected seats retain their game votes. The skip threshold is recomputed from currently connected players.

`client/game-guides.js` supplies the objective, control illustrations, actions and accessible descriptions for every game. The home handbook adds a tip and can preview keyboard, touch or controller layouts. Controller use switches the active instructions to gamepad buttons. Pointer and keyboard activity return to the usual layout, where the saved touch preference takes priority over automatic detection. Previewing another layout leaves this preference unchanged.

The room keeps each participant’s name, color and identity for the standings even after they leave. In free-for-all games, it sorts the round awards in descending order and gives tied players the same place number. Departures appear after the scoring players with zero points. The synchronized standings remain visible for six seconds, including through recovery.

The room’s `round` increases at every start, across cancellations and replays, so recorded results retain distinct keys. The nested `session.completedRounds` advances once per scored result. A canceled co-op round consumes no slot. The active `sessionRound` is the next slot until scoring catches up. The server recomputes competition places after each result and publishes each player's previous place minus their new one. Newcomers have no initial movement. Co-op-only sessions suppress places and count shared wins alongside ordinary 3/0 scoring.

After each fifth completed round with games left, `results` leads to a two-minute `leaderboard`. Each member’s previous break total supplies the five-round gain. The room retains the deadline through recovery and host transfer. Only the current host can send `continue` for that round. Either that command or the deadline resumes selection. The configured last round takes precedence over a break.

## Starfall Festival

The last results timeout and the host’s End game action both call `completeSession`. This freezes standings, including former participants, and releases the session trackers. Ending with no completed rounds opens review immediately. The room guards scoring by round, the award tracker checks the completed count and completion consumes the live roster once.

Minigames record successful actions on the server’s current round object. [SessionAwards](../server/awards.js) folds them and the game’s validated results into per-player totals only after scoring. It keeps no play-by-play history. Only the [chosen awards](awards.md) enter Colyseus state, with title, icon, detail and recipient IDs referencing the frozen standings. A single nested session schema keeps the party schema within Colyseus field limits.

`phase` stays `final`. The server publishes `session.ceremonyStep`, `session.ceremonyStartedAt` and `phaseEndsAt`. Step 0 welcomes everyone for 2.6 seconds. Each award gets four seconds. A five-second crown or team reveal leads to untimed review at step −1. Clients render the current step from synchronized time. Refreshing never runs a local sequence. The host’s next/skip messages must match the current round and step. Skipping preserves every award in review.

Play again checks the host, review step, round and two connected seats, then resets through the lobby and starts with the same settings. Returning to the lobby clears awards, progress and session totals. Party identity, recovery, cumulative scores and personal records survive. Disband sends a final message before closing sockets and invalidating reservations. Clients receiving it or the disband close code stop retries, forget the saved seat and clear the invitation URL. During an interruption the room lookup lets an absent player discover that the party closed.

## Personal stats

After a completed round, the server sends each remaining participant a private `roundRecord` derived from the frozen standings and winner IDs. Spectators, permanent departures and canceled hunts receive no record. Co-op has no individual place. A team loss counts even when worth zero points. Older one-point losses keep their recorded value. An all-blank drawing round awards points without a win. The server retains one result per seat in memory for identification and recovery. A disconnected seat can finish its current round and must reconnect to enter another. Permanent departure drops the cached result.

`client/stats.js` writes per-game totals and the latest 50 scored rounds to `kottabos.stats.v1` in local storage. The seat UUID and the room’s increasing round number prevent duplicate awards across reloads and replays. The record excludes names, invitation codes and recovery credentials. The browser calculates competitive trends from recent free-for-all rounds. Every nickname on the same origin and browser profile shares the history. Storage failures leave the stats usable in memory with a warning. Local history never supplies party scores or affects play.

## Identity and connection recovery

The six-letter invitation code identifies the party, not a player. Each new seat receives a separate random UUID, stored in connection-owned server data. Names and colors are presentation fields. The schema map is keyed by that stable player ID, independent of a transient socket.

Unexpected disconnection marks the player disconnected, clears queued movement, transfers host controls to another connected player, and asks Colyseus to reserve the seat for 120 seconds by default. `onReconnect` restores the same server player object. Permanent `onLeave`, including expired reservations, removes the player and frees the seat. These hooks follow the [Colyseus reconnection lifecycle](https://docs.colyseus.io/room/reconnection).

The first player remains host while connected. New arrivals never displace that player. When the host drops or leaves, the earliest remaining connected seat receives start/stop controls; the former host does not take them back on recovery. Refreshing causes a real temporary disconnect and therefore can transfer controls. The reported latest-joiner takeover was not reproduced in protocol or browser checks; the existing transfer rule was retained and its multi-player regressions strengthened. Host permission never transfers simulation authority away from the server.

The SDK handles reconnecting an existing room connection. Reload/reopen recovery additionally needs locally stored room information and its current reconnection credential; successful recovery must save the rotated credential. Manual SDK recovery returns a new client room object, so handlers must be attached once to that new object and old handlers disposed. See the [SDK connection and manual reconnection documentation](https://docs.colyseus.io/sdk/connection).

The browser uses an exclusive Web Lock for one active PlayBlast tab per origin/profile. A second tab receives a clear message and cannot join or take over. Missing or failed Web Locks support has a distinct unsupported-browser/secure-connection explanation rather than pretending another tab owns the lock. Ordinary HTTP on a LAN address does not provide the secure context available on loopback or HTTPS. The server additionally rejects recovery of an already connected socket through its public `checkReconnectionToken` / `hasReservedSeat` hooks; a racing refresh retries until the old socket is detected as dropped. The code was checked against the pinned installed implementation because the default Colyseus behavior allows active-token takeover.

SDK automatic recovery is configured with zero minimum uptime and no offline message buffer, so an early drop is recoverable and held movement cannot replay after reconnect. Two pinned-SDK details have application guards: credential persistence runs on the next microtask because 0.18.2 fires `onReconnect` before assigning the rotated token; a wrapper around the public connection retry method rejects callbacks belonging to a retired room, because disabling recovery does not cancel an already scheduled SDK retry. Asynchronous recovery/status requests are fenced by an operation generation so a stale response cannot end a newer party. Room listeners are disposed on replacement, and the keyboard controller is constructed only once per page.

New joins first use a 90-second readiness retry budget with separate two-second health/party-lookup request limits. HTML loading pages, failed requests and malformed readiness responses produce retry feedback. Each subsequent SDK join has its own 15-second bound. Cancel aborts both HTTP work and a pending WebSocket, fences any late success, and returns control immediately. The pinned SDK lacks initial-join cancellation, so a small `PendingClient` subclass uses its installed room-factory hook to retire the pending room; this hook should be rechecked on SDK upgrades. The ordinary HTTP matchmaking/seat-reservation path is otherwise retained.

Readiness and recovery use different clocks. Recovery retries stay bounded by the saved disconnect time and reservation duration, with the server deciding whether the credential still holds a seat. Waiting for a waking host does not extend a reservation or restore an old process. Valid JSON must contain the expected health/party shape and consistent instance IDs before the client proceeds. Delayed monitor responses also check their original room, operation and recovery deadline, preserving the earlier asynchronous regressions. Provider loading screens before the app HTML arrives remain outside the application's control.

Disconnecting never restores a floor tile, changes participation, revives an eliminated player, or protects a character from hazards. Reserved seats count toward the twelve-player limit and keep their color and identity. A full party refuses a thirteenth identity while allowing a valid reserved identity to recover. Host controls follow connected players and are not simulation ownership. Explicit Leave Party must clear browser recovery data and stop retries before exiting the room. Browser-local recovery requires the same profile, origin, and retained local data; cross-device recovery is outside scope.

An authenticated `POST /api/leave` uses the locally saved recovery credential to release a reserved seat when the game socket is down but HTTP is available. It compares private server credentials and rejects the stored Colyseus reservation through its normal lifecycle. A guessed room code or token cannot release another player. If all network access is lost, leaving still clears local credentials and stops retries; server-side release then depends on the reservation deadline. Host controls transfer immediately on drop and stay with the new host after the former host returns.

Room state and credentials exist only in this server process. Empty rooms and expired reservations are cleaned up. A fresh server instance has a new instance ID, allowing the client to distinguish restart/session loss from a short transport interruption. A process restart loses parties and scores; there is no crash persistence or migration between processes.

## Verification and next steps

`npm test` runs the focused rules, controller, client-session, real HTTP/WebSocket session and controlled network tests without requiring a built site. `tests/network.test.js` delays TCP data in both directions so added 100/250 ms RTT affects game frames after upgrade, not only HTTP. `npm run test:expiry` separately spends the ordinary 120-second reservation period. `npm run test:production` runs production protocol/boundary checks followed by built-browser cases; build first. Browser suites preserve the original Chrome/Edge recovery cases and add touch/layout, capability and readiness cases. Survival helpers react to synchronized tile warnings and their visible countdowns. Test execution results and unverified behavior belong in [verification](verification.md).

The owner authorized the public source repository and one approved Free Render playtest after the no-spend/account checks. Deployment work is separate from local test evidence. Real phones, remote friends, cold-host observations and subjective game feel remain acceptance tasks until recorded. Tune prediction and game balance from those observations before adding minigames or persistent identity.

## Arcade game rules and state

`arcade-common.js` supplies action validation, round setup, reticle movement and ranked results. Games provide their own ranking values and display units. The party room awards the returned points once and freezes standings.

Every action requires the current round, playing phase, connected identity and participating role. The public schema carries obstacle entities, cell size, game stage/deadlines, charge/distance, the frozen lane count, hits and action/status deadlines. Recovery includes that authoritative state.

A primary pointer press on **Wind!** or a fresh controller **A** press sends one wind action. Track taps and keyboard activation, including a focused button, cannot wind the toy. Each player's token bucket starts with eight burst tokens and refills at 30 per simulation second. This accepts separate fast presses and messages grouped between ticks. The server freezes charge at ten seconds and converts each wind to 10 cm over the eight-second release. All toys share a distance scale capped to fit the board. The shared hill function determines server positions, drawn tracks and toy slopes. Hill amplitude fits all twelve lanes. The lane count and distance scale stay fixed if a player leaves during the race. Recovery retains the same budget and charge.

Runner obstacles publish a contact deadline and type. Their visual center crosses the runner's foot position exactly at that deadline, and they remain visible for 240 ms afterward with each hit resolved once. A 420 ms approach zone, up/down obstacle arrows and a next-action/act-now heading explain timing without relying on color. Jump and duck presentation responds immediately to local controls and reconciles to the server; obstacle and player animation use the same bounded presentation clock. Server jump/duck checks and elimination remain authoritative.

In Dash & Duck the server generates a common sequence of obstacles with separate deadlines for each lane. Up/W jumps, Down/S ducks and Space has no action. At spawn, base travel time decreases by 20 ms per elapsed second from 2.5 seconds to 1.1 seconds. Spawn intervals drop by 12.5 ms per second from 1.6 seconds to a 740 ms minimum. The lane multiplier applies to both. Eliminated players aim with WASD, arrows or the joystick and fire with Enter or **Speed up**. A hit within 28 units increases one runner’s speed by 0.5× up to 3× for the rest of that round. The server scales the remaining approach time, total travel time and next spawn delay together so hazards keep their positions at impact. Each shooter waits 1.8 seconds between attempts. Targets have two seconds of immunity. A faster lane can leave less time between obstacles than a full jump or duck.

`client/arcade-view.js` draws the lane games in the existing Phaser scene. `client/rocket-view.js` adds a star field, planets and propulsion effects. Rocket Relay shares Wind-up's input budget, ten-second charge window and distance reveal. Controller buttons 0 and 1 send the same left and right actions as A and D on a keyboard. Its server accepts the next side based on charge parity and retains that sequence across reconnects.

Lantern Run draws uniformly from four courses in `shared/maze.js` each round. The synchronized map name selects the same layout after recovery. Every start is on a common vertical line. The server checks crossed tiles, records the most recent safe tile, returns a fallen racer to its center after 350 ms and restores movement one second after the fall. Finishers rank first by time, then active racers, then withdrawals. For unfinished racers the server tracks the highest percentage reached using the shortest remaining bridge distance divided by that course's initial distance. The four shortest routes are 40–44 steps long.

Finishing or choosing **Give up** ends movement and enables rock throws. `finishedAtMs` distinguishes finishers from withdrawals after reconnecting. Rock impulses use the same crossed-tile checks as walking. Falling clears momentum and prevents further hits during the return. The round ends when everyone has finished or withdrawn, or after 45 seconds.

Tile Takeover and Bite Hunt share fixed-step movement and spaced starts. Tile Takeover always uses the 16 × 10 court. It publishes a palette index per tile and each player's live ownership count. The server resolves simultaneous occupancy before transferring a tile and protects fresh paint for 800 ms. In this game `tileGoneAtMs` holds paint unlock times so recovering players can see which tiles are still protected. Permanent departures release their tiles. Bite Hunt maintains a bounded pool of pickups, advances fireflies on the server and schedules a replacement 900 ms after each collection. The closest eligible player gets the pickup. Exactly equidistant players share its value.

Both games also use `server/minigames/field.js` for punches. The server checks the round, previous swing, role, stun and two-second cooldown. Every swing spends the cooldown. From authoritative positions, the server picks the nearest unprotected rival within 64 units and breaks exact ties randomly. A hit excludes that player from movement, punching, painting and collecting for 800 ms. Immunity lasts another second. Both deadlines survive reconnects. Prediction stops while stunned, discards pending movement and resumes from the server position with any direction still held.

## Pass the Fuse

The room tracks one carrier and a six-second deadline. The carrier runs at 200 units per second, other players at 170. A handoff within 34 units grants the former carrier 1.25 seconds of protection. The pair must also separate to avoid repeated handoffs while standing together. Each deadline removes one heart and reassigns the firecracker if the round continues. A permanent departure passes the existing fuse on with the remaining time.

Only an eliminated participant can drag a gust. The server validates the endpoints, round, role and previous cast time. It accepts one gust on the board at a time, with a 4.5-second personal cooldown. After a 750 ms warning, the server applies an impulse along a 96-unit-wide strip. Both prediction and simulation use the same decay and boundary limits in `shared/fuse.js`.

## Last Ferry

Living players' last accepted picks stay in a server-only map during each 4.3-second boarding window. A private `ferryChoice` response confirms the sender's ticket and restores it on identification or reconnection. The client matches both round and bell to ignore outdated tickets. Only visible ghosts publish their boat during boarding. Ghosts lock two seconds before the bell. The server permits one per boat.

At the bell, uncommitted players receive a random boat. Only boats with living passengers qualify to sink. The server adds visible ghosts, resolves ties in wave order and publishes the seats and sinking boat together. Each passenger on that boat loses a heart. After a 1.65-second reveal, the wave reverses for another crossing or the room publishes standings. Both Last Ferry and Pass the Fuse rank by survival.

## Lighthouse Heist

The 45-second game uses six alternating sweeps. The server and renderer use shared cover geometry, movement, dock bounds and reflection paths. A carried gem belongs to a player until banked, spilled or released on departure. Carried value reduces speed. The server ranks players by banked value, including eliminated players. A five-point ruby appears at 35 seconds.

The first three synchronized entities represent shoreline mirrors. Each eliminated player can reserve one mirror per sweep, and each mirror can be turned once per sweep. The server recomputes the target sweep to allow at least 1.2 seconds of preview and rejects stale requests. Cover blocks direct and reflected beams. The dock protects runners and each sweep can cost at most one heart.

## Ghostlight Guild

The room starts a 30-second co-op hunt. `server/minigames/ghosts.js` counts the full pairs among the starting players. Each pair adds six wisps, one simultaneous target and one extra life to the single starting life. The team finishes with one crowned ghost. Each simulation step moves connected hunters and computes teams with `shared/ghosts.js`. A hunter targets only the nearest ghost within 150 units. One light freezes a wisp. The closest additional hunter within 54 units traps it. Roles can swap without losing progress while coverage holds. Losing coverage empties the trap.

The final ghost requires two to four connected participants, including the trapper. Ordinary traps take 850 ms, the last takes 1.5 seconds. Server entities carry positions and trap progress. The nested `ghosts` state holds the total, catch count and current group requirement. The client draws beams from synchronized positions. A disconnected hunter contributes no light or trap. The clock keeps running.

Each entity's `due` holds its escape deadline in round milliseconds. Opening wisps have nine seconds, later wisps have five, and the crown has six. A warning appears for the final 2.5 seconds, even on frozen ghosts. The simulation stops at each deadline to resolve completed traps first. Each uncaught escape takes a shared life, clears trap progress and relocates the same entity with a fresh deadline. The client uses the unchanged ID to distinguish an escape from a capture. Room snapshots include `lives` and `lastEscapeMs` for the heart display and escape message.

Co-op standings omit individual places. All remaining participants, including reserved seats, receive three points on the final catch. Running out of lives or reaching midnight is a team loss worth zero points. Permanent departures get zero, and fewer than two remaining participants cancel the hunt. The regular room guard applies the outcome once and preserves the session leaderboard.

## Switch Sprint, Bun Brigade and Meteor Guard

These games share field movement and the team result format in `server/minigames/coop.js`. Only connected participants contribute. Each game checks for cancellation before advancing in bounded steps. The room publishes shared progress through `team`, with the moving objects or pending bakes in `entities`. A clear awards every remaining participant three points, including reserved seats. A loss awards zero. The same room logic as Ghostlight Guild records the result once and excludes spectators.

- **Switch Sprint** draws two to eight distinct switches from twenty sockets, skipping the previous circuit. The server checks 40-unit occupancy circles and resets the shared 850 ms hold if any are empty. A disconnect can reduce the required count to a minimum of two. The next circuit recalculates the count. The goal is seven circuits in 30 seconds.
- **Bun Brigade** uses four stations and each player's `haul` for dough or a bun. The oven queues 1.5-second bake deadlines. Once ready, any empty-handed teammate can collect a bun from the shared rack. The goal is five deliveries per starting participant in 36 seconds.
- **Meteor Guard** launches nine waves at 3.3-second intervals with travel time falling from 3.1 to 1.9 seconds. Each wave sends one meteor per two active players rounded up, plus one every third wave. A shield within 36 units intercepts before the 60-unit crystal boundary is checked. The crystal starts with two lives plus one per full pair. Losing the last life ends the round immediately.

## The eight co-op additions

All eight use `prepareTeam`, `playTeam` and `teamResult`. The authoritative round clock keeps advancing while a seat is reserved. Permanent departures leave the scoring roster. A single remaining seat cancels a round. The ordinary party pipeline awards 3 or 0 once, saves private round records and includes team points in standings. The last five-round leaderboard works the same way across the rotation boundary.

The browser's [co-op controls](../client/coop-controls.js) map labeled HTML buttons, number keys and controller face buttons to the same bounded messages. Server rules check the current sender, phase, round and action. Time-sensitive actions echo a particular obstacle, instruction or previous action, with floating-point times rounded to milliseconds where needed. The display clock can smooth animations without making contact decisions. Field movement accepts a game-specific function shared with prediction. Coupled positions, such as a carried piano, reconcile to server poses.

| Rules | Authoritative state and role handoff |
| --- | --- |
| [Moving Day](../server/minigames/moving.js) | A piece owns its position, angle, handles and damage. Combined input translates and pivots the load. Wall clearance uses the projected footprint. Lost grips become available and the required count can fall to two. |
| [The Usual Critters](../server/minigames/critters.js) | The server keeps the culprit and each private clue in the round. Only that detective gets a round- and case-specific testimony message, including on recovery. The room publishes the crowd, shared evidence and nominations. A remaining detective can share missing testimony. At least two detectives must be connected and every connected detective must share and agree. |
| [Dragon's Pantry](../server/minigames/pantry.js) | Server positions determine bell access, the flame cone, cages, crown pair, banking and escape. A disconnected partner drops out of the crown bonus. After 5.5 seconds short-handed the outstanding quota can fall. Captured players can still be rescued. |
| [Railway Ruckus](../server/minigames/railway.js) | Trains follow server timestamps. Switches, stop signals and flags belong to specific trips. Prepared lines finish after a drop. A stranded line gets a fresh approach with the remaining crew. |
| [Two Left Feet](../server/minigames/knight.js) | Each knight has a course position, cue, accepted limb mask and deadline. Crews of two to four divide the four limbs. A missing pilot triggers reassignment. Opening a gate lets following knights through. |
| [Mind the Gap](../server/minigames/gap.js) | Each connected runner protects the next in seat order. A jump and a partner's temporary bridge must cover one crossing. A drop resolves the current hazard, then a rescue skiff holds the runner until rejoining the pack. |
| [Flock Together](../server/minigames/flock.js) | The server updates steering, grazing, following, naps and charges. A shepherd operating the key releases their followers. Each batch recalculates the remaining target using the connected team. |
| [Return to Sender](../server/minigames/sender.js) | One orb records origin, target and arrival time. A per-defender charge flag prevents double counting. A lost receiver triggers rerouting. A lone survivor can revive a partner while a charge waits. The guardian's shockwave can hit reserved players. |

## Games with timed actions

The room dispatches actions to the active rules module under `server/minigames/`. Each action is checked against the participant, role, round and current game state. The shared helpers describe valid choices for the HTML panel in `client/choice-controls.js` and map inputs to actions. Phaser renders each board in its own view. These games disable walking input.

- **Stack Shack** uses the simulation clock to place a moving room on each player's tower. The server compares the loaded center against the previous roof, records overhangs and resolves votes for the next room. Standings compare floor count, then centered drops.
- **Echo Orchard** publishes one beat at a time. The server keeps the full tune and each player's answer private until the reveal. A private `echoAnswer` message restores the accepted prefix on reconnect. Round, verse and note position checks prevent duplicates. During the reveal, a rotating eliminated player may insert one ghost into the next playback. The browser lowers the music for the fruit sounds. The same beat and ghost cues are visible with sound muted. While using a controller, the orchard draws the mapped face buttons over the four trees and highlights each real cue. Keyboard and touch restore the numbered layout.
- **Deep Dive** runs six 7.2-second dives for every participant. The server reveals `biteAt` 1.7 seconds ahead. The renderer uses the last 360 ms for an open-jawed lunge and waits for the server’s bite before closing the jaws. Even the deepest ascent takes only 1.06 seconds. An ascent that finishes exactly at the bite banks the full haul. A later arrival loses only the unbanked haul. Every diver returns on the next wave.
- **Patchwork Panic** validates quarter turns and locks the first stitch on each piece. The reveal compares the final rotation with the target, charges a heart for misses and tallies fits. Votes from eliminated participants determine the next piece.
- **Shutter Safari** evaluates every subject's position at shutter time. Film counts guard against replaying an exposure. Players who finish their film can call a bird when the board is clear of birds and their cooldown has expired.

## Local music

One looping audio element follows the current phase and game ID. `client/music.js` uses the lobby theme until the first round starts. Results, voting and waiting use the most recent game’s theme. The five-round breaks, festival and final standings share the same theme, which defaults to Last Light. The browser stores a song override for each game, the lobby and the leaderboard alongside volume and mute in local storage. Selecting Auto clears the current override. Short Web Audio cues share the volume and mute controls. A user gesture can resume playback when browser autoplay rules require it. Hidden tabs pause audio.

## Draw the Pattern

The server selects three distinct outlines and advances the whole party together. Each participant has an independent cursor and color trail. The server moves the cursor from bounded directions and checks stroke identifiers before accepting movement or a submission. Returning near the start with at least 90% outline coverage closes a trace. Server scoring combines coverage of equally spaced outline samples with distance-weighted accuracy of the ink. Once everyone submits or the 15-second drawing window expires, the server freezes every attempt, including partial or blank traces. It publishes each participant’s trail, name, color and shape score for a six-second gallery. Reconnecting restores either the drawing or the current gallery.

The five possible prompts are circle, triangle, square, tree and star. An alternative drawing with less than 70% accuracy earns one creativity point if the trail travels at least 200 units, ends within 32 units of the start and encloses at least 2,500 square units. The server checks compactness using `4π × area / perimeter² ≥ 0.15` to reject long retraced strokes. This geometric heuristic is evaluated once per gallery. It uses the recorded trail and full ink length, with no client-reported scores. The server freezes each pen’s first submission time in `finishedAtMs`. At least 90% coverage and 70% displayed accuracy qualify an automatic or manual submission for one speed point per full two seconds left. Timeouts earn none. Creativity and speed points are added to the rounded three-shape average to determine placement. Each recipient sees the bonus in the gallery and standings. A completely unscored round shares last place and skips the winner showcase.
