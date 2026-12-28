# Verification record

## December 28, 2026 — Session formats and Starfall Festival

JavaScript checks and 360 rule and session tests passed locally, including 38 award tests and nine Colyseus session tests. Coverage includes all four formats, filtered selection, canceled and abbreviated sessions, team scoring, ties, rank changes, late joins, recovery during a reveal, host transfer, stale messages and replay. The separate twelve-client recovery and replay test and the full 120-second reservation expiry test passed.

A virtual standard controller completed Quick Blast from setup to replay in development and in the production bundle. Local Chrome captures covered desktop and phone-sized settings, the gold final-round callout, award reveals, coronation and review. Two browsers and four SDK seats completed a five-round competitive session. Separate two- and twelve-player Switch Sprint parties powered all seven circuits with simulated inputs, shared Live Wire and received three points apiece. The host ended those co-op sessions after one round. The shared celebration fit a 568 × 320 landscape viewport.

These checks used automated inputs and emulated phone layouts. Real phones, physical controllers, party balance and the feel of the ceremony with friends remain [human playtests](playtest.md).

## December 28, 2026 — The 30-game collection

[Branch validation](https://github.com/JacobHawkins/kottabos/actions/runs/52376020416) and [PR validation](https://github.com/JacobHawkins/kottabos/actions/runs/52376032273) passed 46 development browser tests, both production server tests and 29 bundled browser tests. The [first main run](https://github.com/JacobHawkins/kottabos/actions/runs/52379465683) stopped at a timeout observing the virtual controller's first A press. The report did not identify the game. The follow-up test watches timed prompts every animation frame, reports the game on failure and keeps the server-side assertions. No game timings changed.

In a local production session two automated clients played all eight rounds over WebSockets with 70 ms of added input delay. They used ordinary actions, accelerated intermissions and the normal round clocks. The first run lost Moving Day and Dragon's Pantry and finished with 18 points each. Slowing the scripted approaches to handles and bells let both players finish with 24 points each. The second run took 30, 30, 28, 46, 39, 39, 30 and 51 seconds in roadmap order. A late Chrome spectator watched each round without joining the standings. The separate full 120-second expiration test passed.

[PR 24](https://github.com/JacobHawkins/kottabos/pull/24) adds the last eight co-op games. Local checks passed JavaScript validation, 313 rule and session tests, twelve-client recovery and replay, and a production build. All eight new games were cleared with two players using simulated inputs. Additional tests cover odd-sized groups, twelve seats, failure, role changes and three-point team wins. One real WebSocket party voted through all eight, recovered a dropped participant each time and verified private detective clues, late spectators, standings and round records.

Local Chrome captures covered desktop, portrait and landscape play for each addition. A virtual standard gamepad exercised actions in all eight games, including the detective's direction, mark and vote. The 30-choice ballot fit the tested 320 × 568 and 568 × 320 viewports. These observations do not establish physical controller support, real phone behavior or balance with human players. Use [the playtest sheet](playtest.md) for those checks.

## November 25, 2026 — game cleanup, responsive winding and local audio

Removed Neon Trails, Maze Munch and Bomb Garden from the registry, controls, renderer, schema, current instructions and tests. Four games remain. Wind-up Rally accepts rapid distinct presses with a bounded burst allowance and races toys along shared rolling tracks. Dash & Duck uses Up/W to jump and Down/S to duck; Space does nothing. Its obstacles now cross the runner's foot position at the authoritative hit deadline, with a bright approach zone, arrow symbols, and a readable next-action/act-now cue above the arena.

Music now loops the selected DK-Water or DK-Racing track only in the lobby. A one-year first-party cookie preserves the song choice. The browser tests verify the cookie, refresh, independent browser settings, muted playback, no music through voting/play/results, and restoration on return to the lobby. Synthesized effects follow local actions and authoritative local dings/death, with an independent mute. Cumulative server cue counters preserve final hits across rapid round transitions; reconnect establishes a fresh audio baseline.

Local Node 24.20.0 verification passed syntax/build, **72 focused rule/session/control/audio tests**, twelve-client acceptance, both production protocol/protection checks, **22 development browser cases** and **14 production browser cases**. The final hill/lane and audio-counter adjustments received a rebuilt production arcade rerun. Keyboard regressions cover six rapid Space presses counting six winds, ignored held-key repeats, all four runner keys, focused-button Space suppression, and Enter for the eliminated runner's stun. Browser instrumentation verifies actual oscillator creation for local actions, three dings and one death, while remote runners' actions remain silent. Rule tests cover the rate bound, twelve lanes, stable tracks after a departure, hazard contact geometry and once-only hits.

Local browser runs use Chrome with `TEST_GUEST_BROWSER=chrome` for independent guest processes; this is not Edge evidence. CI retains actual Chrome and Edge. Screenshots were inspected for phone portrait/landscape layout and obstacle cues. Physical iPhone audio/game feel and remote-person play remain human acceptance work. The original brief and dependencies are unchanged. No hosting resource or billing change is part of this update. Required `validate` must pass before merging through the existing main release workflow.

## November 25, 2026 — five arcade games and quicker jumps

Implemented Wind-up Rally, Neon Trails, Maze Munch, Dash & Duck and Bomb Garden, with server-owned rules and post-elimination erasers, targeting reticles and random bombs. Jump Rope now uses a 300 ms jump and 300 ms interval between starts. Length ballots offer 3, 5 and 10 rounds and default to 3. The original project brief is unchanged.

Local Node 24.20.0 verification: syntax check and production build passed; all **71 focused tests** passed, including ten automatic rounds through all five new games, refreshed identity, authoritative state agreement and once-only scores. The **twelve-client acceptance** passed capacity, reserved-seat recovery, movement, shared results, replay and host transfer. Both built-server protocol/protection tests passed. Controlled network tests passed with approximately 105 ms and 252 ms measured game RTT for the two injected delays.

Five new Chrome browser cases exercise real keyboard/touch actions, all new game renderers, persistent wind charge and collected score, recovery in eliminated eraser/reticle/bomb roles, and portrait/landscape control visibility. The runner case also aims at and stuns a live runner. Screenshots exposed an overlapping landscape action panel; compact action hints and responsive control placement fixed it. Toy and runner lanes now use the available board height for the current player count. Screenshots are ignored local test artifacts.

The full local suites also passed **24 development browser cases** and **16 built production browser cases**. GitHub’s first complete run passed its real Chrome/Edge development suite but exposed a production lobby checkbox race: an unrelated state patch could revert a click before its server acknowledgement. The UI now retains pending host selections until acknowledgement (with a bounded timeout and reset on disconnect/phase/party changes); a new delayed-acknowledgement regression also verifies rapid selections and the nonempty selection guard. Holding Enter on a focused action button now follows the same distinct-press rule as Space. A later PR run passed all checks; the parallel branch run exposed a test timing issue where a random revenge bomb could land in lingering fire and chain before a snapshot. The browser test now waits for that fire to dissipate before observing the new bomb; immediate chain reactions remain covered by rule tests. Required CI must pass on the final revision before release.

The installed local browser is Chrome. Local two-browser checks use separate Chrome processes/profiles via `TEST_GUEST_BROWSER=chrome`; this does **not** establish Edge acceptance. CI retains its real Chrome/Edge configuration. Physical iPhone Safari, new-game balance and remote-person play remain unverified for this expansion. Existing dependencies and lockfile are unchanged; no service or hosting resources were added. The existing large Phaser bundle warning remains.

## November 21, 2026 - local session and lobby checks

Chrome and Edge completed the development and bundled production suites. A three-round browser session exercised a changed ballot, the 98-tile board, a random silhouette, mid-round admission and next-round participation, a shared session win, and a host kick. The browsers loaded the supplied MP3s, advanced playback, changed tracks, and recovered the guest's skin, mute and volume settings after refresh.

Protocol tests checked five automatic rounds, a host-selected rotation with a test-only second registry entry, a pause for a second player, rejection of guest moderation, and release of connected and reserved seats. The twelve-client acceptance test exercised capacity, recovery, scores and replay. Map checks covered all five connected silhouettes and twelve distinct playable spawns on each. Mobile layout and joystick checks used emulation.

## September 20, 2026 — test branch and automatic release pipeline

The owner requested development/testing on a separate branch and automatic Render releases from `main`. Before this setup, GitHub `main` was at `2c34a1f09c49690d9ab7018a87efc8af7c8ebb0b`, Render was serving `682090227c5d099f337315c12ce034b27b0e526f`, and the player-triggered floor, focus UI and sprite changes existed only locally. Work moved to `codex/test` without discarding those changes.

Local pre-release verification passed on Node 24.21.0: `npm run check`, `npm run build`, both production server/protection tests and all nine production Chrome/Edge browser cases. The production browser flow now verifies the bundled 832×3456 sprite PNG and same-origin credits download. The existing Phaser bundle-size warning remains.

Read-only Render account inspection confirmed the existing service still uses Free compute and the workspace remains Hobby with no card on file. Usage at inspection was 2.4 of 750 Free hours, 10 MB of 5 GB bandwidth and 1 of 500 pipeline minutes; current/projected charges were $0. No billing settings or unrelated services were changed.

The existing GitHub-connected Render service was saved and verified as **After CI Checks Pass**, branch `main`. GitHub main protection now requires a pull request, an up-to-date branch and the `validate` check from the GitHub Actions app, including administrators; force pushes and deletion are disabled. No second reviewer is required for this owner-managed repository. [Release PR #1](https://github.com/JacobHawkins/kottabos/pull/1) carries the final CI and deployment evidence; Render's Deploys page identifies the currently live revision.

The first two GitHub runs passed syntax, rules/session and twelve-player checks, but exposed browser test races on the Linux runner: a refresh snapshot could be taken before the sprite scene loaded, and the restart test could stop the server during the initial renderer download. The tests now wait for exactly one scene and the local character's first rendered position before checking repeated refreshes or intentionally restarting the server. Original identity, score, scene-count and listener-count assertions remain. These failures blocked promotion to main, leaving the live service unchanged.

Both affected cases passed locally after the synchronization fix. A related renderer import error is now displayed only for the same still-connected party, so a late failure cannot overwrite leave/ended/recovery feedback. Two deterministic browser regressions hold the module request and release its failure after the desired session state; both passed locally, including the check that a genuine connected-party renderer failure still reports its error.

## September 20, 2026 — supplied Universal LPC sprite sheet

Replaced the code-drawn characters with the owner's supplied 832×3456 PNG, preserved byte-for-byte. Four-direction walking, directional idle and one-shot falling select the verified 64×64 LPC frames; colored ground markers, number badges and the local ring/YOU label preserve twelve-player identity. No server movement, floor, scoring or recovery rules changed. Asset provenance and the generator's complete credit catalog are included, with discoverable footer links; the catalog is a click-only download.

- `npm run check` and `git diff --check` passed.
- Five focused Chrome/Edge browser cases passed across the focused runs: the two mobile cases, twelve-player layout/replay, the player-triggered movement/recovery/results flow, and the new sprite case. Mobile emulation covers portrait, landscape and touch cancellation/release. This is not a new physical-phone playtest.
- The sprite case verifies the actual PNG response, shared texture and distinct identity numbers, multiple walking frames on both clients, directional idle after release, reduced-motion still poses, eliminated final-pose restoration after refresh, score/identity recovery, and replay reset. Desktop and phone screenshots were visually inspected.
- The first new sprite test incorrectly classified Phaser's PNG loader as an image request; it uses XHR. The test now checks the PNG MIME type and path, excluding Vite's asset-URL JavaScript response. The asset itself loaded correctly throughout.
- No dependencies changed. No production build, production test suite or deployment was run. Temporary browser-test servers were stopped. Audio remains disabled; the user's audio question was answered without adding unrequested sound files or playback.



## September 20, 2026 — player-triggered floors and game focus

The owner replaced scheduled/random floor removal with player-triggered collapse, removed player readiness, and requested a larger round view and improved characters. These changes are local and have not been deployed. Older results below describe earlier gameplay and remain historical evidence.

- Each living participant activates the tile under their center for one irreversible 1.8-second warning. Untouched tiles stay safe; all tiles can fall. The seeded schedule, final-island selection and round deadline were removed.
- The host starts with at least two connected players. Ready controls, synchronized readiness and readiness messages were removed. Countdown/playing expand the arena and keep compact connection/Leave/survivor controls; results restore the lobby and scores.
- Characters now have faces, three silhouette variants, animated feet and numbered badges. Presentation respects reduced motion and retains local identification. Tile countdown bars use synchronized deadlines.
- `npm run check` and `npm test` passed: **51 tests**, including 16 rule tests, real session/recovery tests and 100/250 ms added WebSocket RTT. Rules include a real input path lasting beyond the former 45-second deadline, unvisited tiles staying safe, irreversible timers, exact fall boundaries, disconnected vulnerability and a twelve-way final tie.
- `node --test tests/acceptance/twelve-player.test.js` passed: twelve independent SDK clients, movement-driven warnings/falls, shared results/scores, capacity/recovery, host transfer and replay. This is local automation, not twelve humans.
- `npm run test:browser` passed **all 14 Chrome/Edge cases** in 1.3 minutes. Coverage includes actual canvas enlargement, movement-triggered floors, elimination/recovery, shared scores and host replay, twelve numbered characters, full-browser reopen, duplicate-tab protection, startup cancellation and server restart. Chrome touch emulation verifies release/cancel/rotation, portrait at 390×844 and 320×568, and landscape at 844×390 and 568×320. Screenshots were visually inspected; emulation is not physical-phone acceptance.

The first browser pass caught stale Phaser parent-size caching on phase changes and a crowded twelve-player landscape lobby banner. The renderer now measures its parent before refreshing FIT scaling; lobby spacing/banner were adjusted. Edge labels are kept inside the canvas. Browser tests assert actual canvas enlargement and visible touch controls, including narrow portrait and short landscape dimensions.

No production build, production suite, public deployment, new physical-phone run or remote-person test was performed for this change. Existing production tests were adapted, but require a fresh authorized build before execution. Human playtesting should tune the 1.8-second warning and assess two-player/twelve-player route variety.


## September 19, 2026 — twelve-player foundation

The owner expanded the shared party maximum to **twelve**, for the current game and future minigames. Admission and reserved-seat limits now use twelve; every occupied seat has a distinct color and stable number. The current game has twelve separated starting positions, a four-column/three-row lobby, compact phone rosters, prominent local identity and wrapped result awards. The two-square finale and two-minute recovery remain intact.

Local verification on Node **24.21.0**:

- `npm run check`, `npm run build`, and **54 focused tests** passed. These include 19 rule tests and a real full-capacity reservation/expiry test. Existing controlled 100/250 ms game WebSocket delay/recovery checks passed.
- `npm run test:production` passed **two server/protection tests and all nine built-browser cases** in 55.9 seconds of browser execution. The new twelve-player browser case uses Chrome touch/viewport emulation plus Edge and ten actual SDK sockets. It checks all twelve numbered characters painted within the board, phone overflow at 390/320-pixel portrait and 844×390 landscape, identity numbering after seat replacement, results/replay, full-capacity refresh and host transfer. Existing touch movement/release/rotation cases passed.
- `npm run test:browser` passed **all fourteen development-browser cases** in 1.7 minutes, including original whole-browser reopen, eliminated refresh, duplicate-tab protection and server restart.
- `npm run test:twelve` (the standalone `tests/acceptance/twelve-player.test.js`) passed a complete **20-second round with twelve independent SDK sockets**, all twelve surviving the final pair, full-capacity recovery with credential rotation, thirteenth-player rejection while connected and reserved, all-player movement, identical scores/results, replay, host transfer, replacement and a second-round start. Its controllers use visible synchronized warnings, never the private future schedule. Cleanup disposed the party.
- The local SDK run observed 240 game pings: median **1 ms**, p95 **3 ms**, maximum sampled server simulation callback **1.37 ms**. These are observations from one automated local party, excluding encoding/transport from callback timing; they are not a hosting or physical-device performance guarantee.

Screenshot review covered portrait, landscape, desktop and results. It found an overlapping lobby banner in short landscape; the text was shortened, and a browser assertion now checks the banner stays below the bottom row. The final syntax check, production rebuild and twelve-player built-browser case passed again (17.0 seconds), and the updated landscape screenshot visibly shows all twelve unobscured characters. The existing Phaser bundle-size warning remains.

The first twelve-player revision **`2eda1f0bd7c34cd3945fe11ffbcc2b25beb33819`** deployed successfully to the existing Free service after a 41.3-second rollout begun at 16:46:58 MDT. All twelve public SDK joins worked, but its first overflow assertion failed because the SDK received HTTP 522 with an unhelpful message; a bounded raw-response probe confirmed an HTML response. Installed Colyseus code uses 522 for locked/unavailable rooms, which conflicts with the managed proxy's gateway error handling. Both temporary parties were cleaned up.

The fix maps matchmaking HTTP 522 to standard 409 while preserving JSON code/message and the existing admission checks. The strengthened acceptance requires raw 409 JSON and a useful SDK rejection before and during a reserved seat. Syntax, all **54 focused tests**, both built-server tests and the strengthened full twelve-client local case passed afterward. The corrected live revision and public acceptance will be recorded below.

Corrected application revision **`682090227c5d099f337315c12ce034b27b0e526f`** deployed successfully at **https://kottabos.onrender.com** after a 42.7-second rollout begun at 16:53:09 MDT. Render confirmed that exact commit, Node 24.21.0, clean lockfile install/build and production startup. The next public SDK run passed capacity/recovery and completed the full 45-second round with twelve survivors and matching scores, but timed out awaiting the standalone SDK host's explicit leave: its default automatic retry restarted after an abnormal socket close on the hosted route. The application already disables retry before explicit leave. The test harness now does so too, with recovery exercised explicitly; this is a test-only correction. All temporary seats from the incomplete run were released.

The corrected **public twelve-SDK-client acceptance passed** in **91.9 seconds**. All twelve completed the normal **45,000 ms** round and survived the fully observed two-square finale, with identical results/scores. Raw HTTP and SDK checks confirmed clear thirteenth-player rejection both while connected and while a seat was reserved. Identity recovery with rotated credentials, all-player movement, replay, host leave/transfer, replacement and the next twelve-player round start passed. Cleanup confirmed the temporary party no longer existed. From this computer's internet route, 528 game pings observed **25 ms median / 28 ms p95**; maximum sampled simulation callback was **1.99 ms**. These are one-party observations, not twelve phones or a multi-party benchmark.

The **public twelve-player browser case passed** in **1.4 minutes**, using the deployed HTTPS page in Chrome with phone emulation, Edge, and ten SDK clients. It verified 12/12 roster and painted characters, stable numbers through replacement, portrait/narrow/landscape layouts with no overlap from the lobby banner, matching results, replay, refresh at capacity and host transfer. No uncaught browser JavaScript errors were reported. It was run with `PLAYTEST_URL=https://kottabos.onrender.com` and `playwright test --config playwright.remote.config.js tests/browser/twelve-player.spec.js`; the remote configuration now includes that case alongside the basic Chrome/Edge smoke test.

Test players left, isolated browsers closed, and no temporary local test servers remain. The user's open game page was refreshed and shows **2–12 PLAYERS**. The existing Free service remains available and may idle normally; no keep-awake task exists. Subsequent test/documentation-only commits do not change the deployed application revision above. Twelve is recorded in contributor guidance as the shared foundation for future games; this completes the owner's requested stopping point for today's development.

Twelve physical players, real iPhone performance at that size and four concurrent full parties are **not** established by these checks. The first successful human computer/phone report below predates this update. No dependencies, hosting tier, extra service or automatic deploy setting were changed. The original brief and prior verification sections remain historical records.

## September 19, 2026 — two-square finale update

The owner requested two final squares with a random last removal. A round now shrinks toward one of twelve adjacent pairs in the central 3×3 area. For a normal 45-second round, both are safe from 38.2 to 40.7 seconds, one warns for the full 1.8 seconds, and it disappears at 42.5 seconds. The final choice uses a separate seeded stream from the earlier collapse pattern. Early elimination can still finish a round before these stages.

Local checks on Node **24.21.0** passed:

- `npm run check`, `npm run build`, and **all 51 tests in `npm test`**. The build retains the existing Phaser chunk-size warning.
- The **16 rule tests** include state-by-state 45/20-second finales, all twelve pair locations and both possible survivors across 200 seeds, connected/reachable floor, crossing to the survivor, simultaneous falls, once-only scores, and a three-second test-round fallback that keeps both final tiles safe instead of shortening their warning.
- **Two built-server protocol/protection tests**, the original full-round Chrome/Edge browser case (24.9 seconds), and the built-app Chrome/Edge invitation/host/recovery/results/replay case (10.1 seconds).
- The focused suite also reran actual game WebSocket delay/recovery checks at 100/250 ms added RTT. No dependency, client rendering, player limit, recovery protocol or hosting configuration changed.

Four players remains the implemented room cap. Eight is a proposed next implementation/test target, not measured capacity. More players require additional distinct spawns/colors and a lobby/roster layout suited to phones; the existing separate four-room pilot cap is also not a hosting benchmark. The earlier human phone report below predates this finale update.

Application revision **`4dc847297877278ef01df415c2111c23be7c25fe`** was published to public `main` and manually deployed to the existing Free service at **https://kottabos.onrender.com**. Render reported **Deploy succeeded | Live** after a 41.2-second rollout begun September 19, 2026 at 16:31:53 MDT. Logs confirmed that exact revision, Node **24.21.0**, a successful clean lockfile install/build and production startup. Auto-deploy remains Off; no new resources or hosting settings were changed.

`PLAYTEST_URL=https://kottabos.onrender.com npm run test:remote` passed the public Chrome/Edge acceptance case in **35.3 seconds**: HTTPS/WSS, distinct invitation join, stable host, three guest refresh recoveries, matching round results/scores, replay and explicit leave. That public smoke case is not a claim that players survived to the final pair; the state-by-state rule checks and full-round local browser case verify the ending. Test players left and temporary browsers closed. No local test-server listeners remained. This documentation follow-up does not require another deployment.

## September 19, 2026 — web and phone phase

The owner reported successful local playtests, a perceived host transfer on later joins, visible movement delay between screens, and predictable center-island endings. Four-player protocol tests did not reproduce joins stealing host: the existing rule keeps a connected creator and transfers on refresh/drop/leave without taking controls back on rejoin. The UI now names the host and explains this rule. Final islands now vary across nine central tiles; 200-seed rule checks prove variety, connected remaining floor, and reachable escape within the warning interval.

The server remains the authority for movement, hazards and results. Screens show predicted/interpolated presentation; remote characters have 100 ms interpolation delay in addition to network travel. Agreement on outcomes does not imply simultaneous pixels or perfect internet game feel.

### Local verification completed

- Downloaded official Node **24.21.0** Windows runtime, verified its ZIP against official SHA-256 checksums, and used it for clean `npm ci --include=dev`, production build, syntax checks and the combined automated tests. Existing Node **22.18.0** also ran protocol/browser checks. No Colyseus/Phaser version changed; lockfile retained. Installation reported zero vulnerabilities.
- Final `npm run check` and **all 46 tests in `npm test` passed** on Node 24.21.0, with production tests kept separate so the focused suite does not require `dist/`.
- Vite production output is approximately 7.6 kB HTML, 14.6 kB CSS, 191 kB initial JS and a separately loaded 1.38 MB Phaser/game chunk (before compression). The large-chunk warning remains; Phaser only downloads after joining. No HMR, simulated-drop control, source maps or `window.__partyDebug` ships in the production path.
- Original **seven Chrome/Edge browser cases passed**, including whole-browser reopen, identity/score preservation, duplicate-tab protection, explicit leave during retry, stale health response, eliminated recovery, host transfer and server restart. The full-round test now follows visible safe tiles with keyboard events instead of assuming a center island.
- Focused input/controller tests cover analog dead zone, bounded combined touch/keyboard direction, capture, extra finger, release outside, cancellation/lost capture, blur/pagehide/visibility/rotation, disconnect, elimination and phase/round clearing.
- **13 deterministic client-session tests** cover provider HTML, bounded readiness, cancellation during health/matchmaking/WebSocket handshake, stale operations, corrupt saved timing metadata, full/missing parties, expired recovery and page close.
- **Four production recovery browser cases passed** with controlled provider HTML, held health and matchmaking responses, and a held WebSocket handshake. These use the shipped UI without debug hooks.
- **Two built-server protocol/protection tests passed**: a full round, identical scoring, recovery and replay; only public assets exposed; unknown APIs and source paths remain errors; origin rejection on HTTP/WebSocket; oversized/chunked JSON rejection; forged forwarded IP cannot evade limits.
- A transparent TCP proxy delayed every data chunk in each direction by **50 ms or 125 ms**, adding approximately **100 ms or 250 ms RTT to actual game WebSocket traffic**, not merely HTTP. Node 24 run measured game ping RTT **125.0 ms / 272.9 ms**, with HTTP **158.9 ms / 270.8 ms**. Movement ordering, three repeated recoveries, host transfer/no reclaim, disconnected hazards, eliminated recovery, scores once and explicit leave passed. This is controlled delay/interruption, not a packet-loss or mobile-radio benchmark.
- The separate full ordinary expiry test retained a disconnected player through 119 seconds, removed the seat at **119,991 ms after the test observed the drop**, rejected the old credential, and admitted a fresh identity. Normal server configuration remains 120 seconds; the small observation offset is expected.

### Production/mobile integration and publication

Final local production run on Node **24.21.0** passed **two protocol/protection tests and all eight built-browser cases** in 41.3 seconds of browser execution. The latter includes Chrome/Edge invitation/host/round/repeated refresh/results/replay, cold-host cancellation, four delayed-recovery cases and two mobile/capability cases. No uncaught browser JavaScript errors were reported.

The mobile cases used desktop Chrome with touch emulation at **390×844 portrait** and **844×390 landscape**. Actual CDP touch sequences drove the joystick; visible canvas pixels on both clients proved movement. Tests covered the dead zone, second finger, release outside, cancellation, normal scrolling over the canvas, keyboard input, rotation, scores/replay, refresh identity and touch-toggle persistence. Portrait/landscape screenshots were visually inspected and an intrinsic-width overflow fixed. These are not iPhone Safari tests.

Screenshots/test artifacts are ignored local files, not public repository content. Test setup uses isolated browser profiles and controlled local ports; everyday browser profiles are untouched. Source publication and live-service results are recorded separately below.

### Still requires people and real devices

The intended physical target is **two iPhones using Safari**, possibly Chrome on iPhone. After deployment, the owner reported playing with a browser on their computer and their real phone, with **no problems**, and said they **liked it**. This is human real-device smoke-test evidence, separate from automation. The phone model, iOS/browser version, network arrangement and individual checklist scenarios were not recorded, so this report does not establish every recovery/rotation case or broad Safari compatibility.

Four players, a friend on another network, phone app switching/screen lock, Wi-Fi/cellular switching and real idle cold-start timing still need specific observations. Use [the family acceptance sheet](playtest.md). Injected loading HTML only tests the app's response; public browser automation runs from one computer and is not a remote-family session.

### Live deployment and public smoke test

- Public game: **https://kottabos.onrender.com**. Public source: **https://github.com/JacobHawkins/kottabos**, branch `main`, created with explicit owner authorization.
- Deployed application revision: **`b66814ebca7ed1daf83519bd8622fd1e471d6774`**. The initial deploy began September 19, 2026 at 16:16 MDT. Render's build log confirmed Linux Node **24.21.0**, a clean lockfile install with zero reported vulnerabilities, and a successful Vite build. Later documentation-only commits do not change the deployed application; auto-deploys are off.
- Service configuration was verified in Render: **one Free Node Web Service, Oregon, `main`, auto-deploy Off, PR previews Off**, build `npm ci --include=dev && npm run build`, start `npm run start:prod`, health `/api/health`. Normal 120-second reservation, 3-second countdown, 45-second round and four-room cap are set. No other existing service, billing setting, card, trial, disk, database or external monitoring was changed/created.
- `npm run test:remote` with `PLAYTEST_URL=https://kottabos.onrender.com` passed **one public Chrome/Edge acceptance case in 39.8 seconds**. It checked HTTPS asset loading, actual **WSS** connections, distinct players/invitation, host stability, three guest refreshes with the same identity, a round, matching preserved scores, results/replay, host leave/transfer and explicit leave. No uncaught browser JavaScript errors or production debug controls were present. Both test players left; browsers closed.
- Public `/api/health` returned healthy and `reconnectionSeconds: 120`. Settings showed a Live successful deployment. The post-test billing page still showed **no card**, $0 accrued/projected charges and rounded usage counters of zero. Its service count still lagged creation, so those counters are not a measurement of zero resource consumption; check after reporting catches up. The account's no-card suspension behavior is the spending safeguard.
- All temporary local test/production/development servers were stopped; no listeners remained on the task's 2567/2579/2580/2581/2583 ports. **The intentionally deployed Render service remains active** and is allowed to idle normally. No keep-awake job exists.

Milestones 4A–4E have implementation/automated evidence above. 4F has an owner-reported successful computer + real-phone session; broader four-player, remote-network and phone lifecycle acceptance remains pending.

## September 15, 2026 — original local milestones (historical)

Verified on September 15, 2026, on Windows with Node.js 22.18.0 and npm 11.5.2. This record covers the first three milestones in the project brief. Tests used this computer's loopback interface; no remote service, account, login, deployment, or purchase was involved.

## Commands and environment

| Check | Result |
| --- | --- |
| `npm install --no-fund` | Installed the pinned dependency graph; npm reported zero vulnerabilities. `package-lock.json` retained. |
| `npm ls --depth=0` | All eight direct packages resolved to the intended exact versions, with no invalid peer dependency report. |
| `npm run check` | Passed project JavaScript syntax and JavaScript-only source checks. |
| `npm test` | Passed 20 tests as reported by Node: 10 rules tests, nine session subtests, and their parent test. |
| `npm run test:browser` | All seven complete browser acceptance cases passed in 1.1 minutes, including the delayed-health-response regression, with zero uncaught browser JavaScript errors. |
| `npm start` | Serves the page and Colyseus together at `http://127.0.0.1:2567`. |
| Unaccelerated default round | Two real SDK connections played a full default round: countdown about 3,013 ms, round about 44,953 ms wall time / exactly 45,000 ms simulation time, both survivors received the same +1 tie and scores. Health confirmed the ordinary 120-second reservation. |
| Starting a second server on the occupied port | Exited with code 1 in under one second and explained which port was occupied; the original server kept running. |

Browser automation launched the installed **Google Chrome 153.0.8010.37** and **Microsoft Edge 153.0.4234.32**, each in an isolated test profile/context. These are two different browser applications. The whole-browser reopen case launched and closed a separate Chrome process with a temporary persistent profile; everyday browser profiles were not modified.

The acceptance server uses port 2579, a 350 ms countdown, 20-second rounds, and four-second reservations to keep repeated tests quick. The restart case owns a separate server on port 2580 and actually stops and starts that Node process. These overrides are supplied by the tests, not by joining players. The ordinary startup defaults are a three-second countdown, 45-second rounds, and 120-second reservations.

## Milestone 1: foundation and lobby

- Created a party in Chrome and joined it from Edge using the invitation URL; verified the short code, distinct player IDs, unique colors, both roster entries, and visible Phaser characters.
- Verified invitation query strings contain the public room code and no recovery credential.
- Verified invalid nicknames are rejected, fresh identities are server-generated, readiness is synchronized, and a non-host cannot start the round.
- Verified the four-seat limit includes disconnected reservations and that an expired or explicitly released seat can be reused.
- Verified a second tab in the same browser profile gets a clear active-tab message without duplicating or taking over the player. Protocol tests also rejected an active credential takeover.

## Milestone 2: playable round and replay

- Started a round through the real ready/start buttons and observed the same authoritative playing phase in both browsers.
- Moved characters using actual browser keyboard events and verified their server positions changed. Walked survivors toward the center and another player toward a tile that later disappeared.
- Verified floor warnings, falling, elimination, spectator state, late join during a round, and inability to revive by refreshing.
- Verified both browsers display the same results and scores, refresh retains an earned score, and replay returns the persistent party to the lobby for another start.
- Rule tests cover fixed-speed normalized movement, bounds, deterministic warning schedules, exact warning/fall boundaries, deadline ties, simultaneous final falls, sole-survivor wins, and permanent-removal boundary cases.
- Input/session tests verify duplicate sequences and invalid/unbounded values cannot add movement, and the server consumes at most one command per simulation step.

## Milestone 3: recovery acceptance

| Brief acceptance item | Verification |
| --- | --- |
| Refresh in the lobby and during a round | Same player ID restored, roster count unchanged; repeated lobby refreshes and playing/results refreshes passed. |
| Brief interruption | Closed the real game WebSocket and delayed automatic retry for three seconds, both in the lobby and during play. The other browser saw disconnected state and stopped movement, then the same identity rejoined. |
| Close and reopen | Passed tab close/reopen with preserved local storage and full Chrome process close/reopen with a persistent test profile. |
| Rejoin after elimination | Browser refresh preserved elimination and spectating; protocol test also disconnected a character through an authoritative hazard and rejoined without revival. |
| Creator leaves | Host controls transferred, the remaining party continued, and replay/start controls worked from the new host. |
| Explicit leave | Cleared local recovery and released the seat. Also left while the SDK had a pending retry; no ghost reconnection or duplicate seat appeared. Authenticated HTTP release rejected guessed credentials. |
| Expired reservation / unavailable party | After a four-second test reservation expired, the UI explained the loss and successfully joined a fresh identity by room code. Empty rooms were cleaned up. |
| Repeat recovery | Three refreshes and additional drop/reopen cycles retained eight application room listeners and one Phaser scene. No duplicate players, scores, or actions appeared. |
| Server restart | Stopped and restarted the isolated server, observed an ended-session explanation in both browsers, and created a working new party with a new identity. Protocol tests confirmed old credentials were invalid. |

A focused timing regression holds a health response until after automatic recovery succeeds, then releases it. This verifies that an old health poll cannot mistake the cleared recovery deadline for an expired reservation and end the restored connection. The page-close path also detaches the departing room before closing its socket so SDK close callbacks cannot initiate another manual rejoin.

## Visual and performance observations

Inspected full-page screenshots of the home screen, two-player lobby, playing/eliminated view, and results at a 1360-pixel viewport. The Phaser canvas, placeholder players, tile grid, roster, score display, controls, and recovery feedback rendered without overlap. Screenshots and diagnostic JSON are generated under ignored `test-results/`; an additional startup smoke capture is under ignored `artifacts/qa/`.

Representative local end-of-round samples from both browsers showed **60 FPS**, **1 ms application ping RTT**, about **0.01–0.02 ms server simulation callback cost**, **zero pending inputs**, **eight application room listeners**, and **one Phaser scene**. These are spot observations, not percentile measurements or a performance guarantee. Server callback cost excludes encoding, transport, and the rest of the event loop.

Implementation review also checked local prediction, acknowledgment replay, focus-loss clearing, and remote interpolation. A focused controller smoke check exercised the fractional-tick preview and acknowledgment path. Feeling responsive and being fun still require human playtesting.

## Not verified or intentionally deferred

- No remote friend, real internet route, public hosting, TLS, physical network adapter interruption, or sustained artificial latency/loss was tested. Turning off Wi-Fi does not disrupt traffic to `127.0.0.1`.
- Reservation expiry was accelerated for automation; the full 120-second wait was not timed end to end. The configured ordinary default is 120 seconds and the same expiry path is exercised.
- Safari, Firefox, mobile input, poor GPUs, prolonged background suspension, and heavily overloaded server behavior were not tested.
- Node 24 was not executed on this machine; the tested runtime was Node 22.18.0. Both are supported LTS lines, and dependency engine constraints were checked.
- No production build was run; local development and targeted tests were the authorized deliverable. No production persistence, cloud resources, or deployment were added.
- Closing/refreshing loses identity if browser-local credentials are deleted. Restarting the server always loses in-memory parties and scores. Fully offline explicit leave cannot notify the server until connectivity returns, so its seat expires normally.
- The center island allows shared survival ties. Art, sound, competitive balance, correction smoothing under internet latency, and additional minigames remain future work.
