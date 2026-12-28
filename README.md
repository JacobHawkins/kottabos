# PlayBlast

PlayBlast is a browser party game for **two to twelve people**. Compete in **18 free-for-all games** or team up in [12 co-op games](#co-op-games). Create a private party, share its code, and choose games by party vote, fixed rotation or shuffle. Choose a length or keep playing until the host calls everyone back for the **Starfall Festival**.

The [PlayBlast roadmap](docs/roadmap.md) describes the 30-game collection, the optional finishing touches and how to keep the game fair for newcomers.

**Play:** [playblast.onrender.com](https://playblast.onrender.com). Open in desktop Chrome/Edge or iPhone Safari, create a party and share its invitation link. Use WASD/arrows or the joystick on the tiles. On the jump wheel, press Space or tap. The Free host can take about a minute to wake. The owner reported a successful computer + real-phone playtest with no problems; broader acceptance is tracked in [the playtest sheet](docs/playtest.md).

Built with Phaser, plain JavaScript ES modules, Node.js, and Colyseus. [PARTY_GAME_PROJECT_BRIEF.md](PARTY_GAME_PROJECT_BRIEF.md) preserves the initial specification; the owner subsequently expanded the shared party maximum to 12. Future minigames should reuse this party, recovery and score foundation. No TypeScript source or compilation workflow is used.

GitHub protects `main` with required pull requests and passing `validate` checks, and Render deploys it after CI passes. See [verification](docs/verification.md) and the [initial release pull request](https://github.com/JacobHawkins/kottabos/pull/1) for checks and deployment evidence.

## Start locally

Prerequisite: Node.js **24.21.0**, pinned in `.node-version`, with npm. Local compatibility remains Node 22.12.0 or newer. The production build was also tested on Windows with the pinned Node 24 runtime. Use current desktop Chrome and Edge for the keyboard walkthrough; iPhone Safari is the real-device playtest target.

Dependencies are already installed in this workspace. Start the page and multiplayer server together:

```powershell
npm start
```

Open **http://127.0.0.1:2567**. Keep the terminal running. Press **Ctrl+C** to stop everything. This server binds to the local computer only; there is no cloud service or public deployment.

**Returning another day:** nothing needs to stay running between playtests. Open PowerShell in this project folder and run `npm start` again. Create a new party; stopping the server ends the previous in-memory parties. The [first development journal](gamedevjournals/001-first-playable-version.md) includes a short return-to-play checklist, a candid account of the build and its mistakes, and a learning path through the code.

For a fresh checkout, install the pinned dependencies first:

```powershell
cd C:\Users\JakeS\Documents\Projects\kottabos
npm ci
npm start
```

Always use the same origin, `http://127.0.0.1:2567`, for recovery. `localhost`, a different port, and a different browser profile have separate stored credentials.

## Play in Chrome and Edge

Open **How to play** for the basics or **Minigames** for all 30 game guides. Each guide shows the goal and pairs the controls with their effects. Preview **Keyboard & mouse**, **Touch** or **Controller** without changing how you play. The instructions before each round use your device’s controls, including any **Touch controls** preference you set in the lobby. Invitations put **Join party** first with the code filled in. The [art guide](docs/art.md) covers the village, animated crew and editable Pixelorama sources.

1. Open http://127.0.0.1:2567 in **Chrome**. Enter a nickname and click **Create a party**.
2. Copy the invitation link using **Copy link** next to the six-letter code. Open it in **Edge**, enter another nickname, and click **Join party**. Alternatively, open the main URL in Edge and enter the same code.
3. Each browser is a distinct player. Both names and colors appear in the party list and arena. A second tab in the same browser profile is blocked while its first tab is open. Separate browser profiles also work.
4. Select a color under **Your character** and click **Lock in**. With two players connected, the host can choose **Begin session** immediately. The defaults are **Endless**, **All minigames**, **Party vote** and instructions on. Everyone can see the host’s [session settings](#session-settings) in the village.
5. Stay on the Platform always uses the **16 × 10 Courtyard**. Move with **W A S D** or **arrow keys**. Click the arena first if the nickname field still has focus. Diagonal movement has the same speed. Switching away from the page clears held keys.
6. Every tile a living player stands on glows orange and cracks for **1.8 seconds**, then disappears. The shrinking bar shows time remaining. Leaving or revisiting never resets its timer, and untouched tiles remain safe. A character falls when the center of its colored base reaches a missing tile. The arena boundary is solid. Punch a nearby rival with **Space**, **Punch** on touch or **A** on a controller. Once you fall, [throw rocks](#brink-and-rock-throws) while at least two opponents are still standing. Late arrivals watch until the next round.
7. Each free-for-all game awards **1 point plus 1 for each opponent you beat**. With five distinct finishes, players earn **5, 4, 3, 2, 1**. Two players tied for second both earn 3, giving **5, 3, 3, 2, 1**. In survival games, staying in longer places you higher. Simultaneous eliminations share a place. Reserved players still compete. Late spectators and players who leave the party get no points for that round.
8. When a game is selected, the party gets **24 seconds** to read the instructions. A majority can skip to the countdown. The host can choose **Skip all instructions** or toggle **Skip instructions for this party** in Host controls. The setting lasts until the host turns it off or disbands the party.
9. Each round ends with six seconds of results. Arrows show changes in overall session rank. After every fifth completed round with more to play, compare points and **Last 5** gains. The host can choose **Continue now** or wait two minutes for play to resume. Co-op-only parties track shared wins and see everyone’s contributions without individual places.
10. The last scheduled round goes straight from results to the **Starfall Festival**. The host can also choose **End game** at any time. Only completed rounds count. Ending before the first result goes straight to review.

## Session settings

| Format | Rounds | Breaks after |
| --- | --- | --- |
| Quick Blast | 5 | None |
| Party Night | 10 | Round 5 |
| Championship | 15 | Rounds 5 and 10 |
| Endless | Until the host ends it | Every five rounds |

Choose **All minigames** (30), **Competitive only** (18) or **Cooperative only** (12). **Skip instructions** applies to the whole party. The final round gets a gold banner even with guides off. Every round uses the same scoring rules. A canceled co-op round leaves the current slot open.

- **Party vote** gives everyone five seconds to pick or change a game in the pool. Tied leaders go to a random draw. With no votes, the ballot stays open for the first pick.
- **Sequential** follows the collection order within the pool and starts over at the end.
- **Shuffle** draws each eligible game once in random order, avoiding back-to-back repeats across shuffles. Votes can still repeat a favorite.

## Starfall Festival

The party gathers on the village waterfront for [up to four awards](docs/awards.md), followed by a coronation or a shared co-op celebration. Tied champions share the stage. The host can choose **Next** or **Skip to scores** for everyone. Awards never change scores. Rejoining takes you to the current moment.

The final standings and awards stay open for review. **Play again** starts fresh with the same settings, party code and people. **Change settings** focuses the host’s controls back in the village. **Return to lobby** lets everyone roam again. **Leave party** gives up your seat. The host can remove a player in **Host controls** or close the room for everyone with **Disband party**.

In Stay on the Platform, your routes create the floor pattern. Starting tiles begin their timers when play begins, after the countdown. Every tile can fall, including the center; there is no random removal, protected final island or timed wave. Players can share tiles, but sharing never extends a timer. A punch stuns a rival on the cracking floor. A rock can knock them onto a missing tile even while stunned.

On phones, use the thumb joystick in the lobby and on the tile board. Drag to move, release to stop. The **Touch controls** toggle also works on hybrid devices. Rotation, canceled gestures, loss of focus and reconnection clear input. Normal scrolling and zoom remain available outside the control, except on the arena when aiming a gust in Pass the Fuse. Use the hosted **HTTPS** invitation. Plain HTTP on a LAN address does not supply the secure browser features used to guard duplicate tabs.

The first player keeps host controls when others join. A refresh/drop/leave transfers those controls to a connected player; rejoining does not take them back. The current host is named in the party interface. This permission never changes simulation authority: positions, floor hazards and scoring are settled by the server.

## PC controllers

Join the party as usual, connect a controller and press a button in the lobby. PlayBlast uses the first controller the browser reports with a standard mapping. Release the button and center the stick to begin. There is one player per browser profile. Use **Minigames → Controller** on the home screen to preview the controls.

| Task | Controller |
| --- | --- |
| Move or aim | Left stick or D-pad |
| Edit session settings in the village | **X**, D-pad up/down to choose and left/right or **A** to change, **B** to finish |
| Begin a session, continue at a leaderboard or return to the lobby as host | Start / Menu |
| End early | **Start** during play or **Y** at a leaderboard, then confirm |
| Advance or skip the festival | **A** for next, **Start** for scores |
| Choose a final action | D-pad, then **A** |
| Choose a game and vote | D-pad to highlight, **A** to vote |
| Vote to skip instructions | **A** |
| Punch, surface, jump, boost, wind, finish a drawing, throw a rock or use a single action | **A** once per press |
| Dash & Duck | **A** jumps, **B** ducks. Once out, aim and press **A** to speed up an obstacle. |
| Rocket Relay | Alternate **A** and **B**, starting with **A**. |
| Patchwork Panic | **LB** and **RB** rotate. **A** stitches. |
| Numbered choices and votes during a game | **A**, **B**, **X**, **Y** in the order shown |
| Lantern Run | **View / Select** gives up the race. Aim and press **A** to throw. |
| Pass the Fuse after elimination | Aim, hold **A**, move the stick and release **A** to cast a gust. |

The prompts use Xbox labels. **A/B/X/Y** are the bottom/right/left/top face buttons (×/○/□/△ on PlayStation), and **LB/RB** are the left and right shoulder buttons. Keyboard, mouse and touch still work. If the controller is unplugged or unavailable, play continues with those controls.

## My stats

Open **My stats** on the home screen, even before joining a party. See points, rounds and wins by game, plus your most recent 50 results with dates and places. Free-for-all stats separate solo wins from shared wins and count opponents beaten. The win rate includes both kinds of wins. Compare the latest five free-for-all rounds with the preceding five once you have enough recent games. Co-op wins have their own record.

Stats start with the first scored round on this version. Leaving a party or starting another session keeps them. All nicknames on this site in the same browser profile share the record. Use separate profiles for separate histories. Clearing site data erases the record, and it stays on that device. If storage is blocked or full, new results last only while the page is open.

## Co-op games

Move with WASD or arrow keys, the touch joystick, or a controller’s left stick or D-pad. The team wins **3 points per player** or loses together for **0 points**. There are no individual places. Late arrivals watch until the next round. A disconnected teammate keeps their seat and score but cannot help until they reconnect. If fewer than two participants remain in the party, the round is canceled.

### Switch Sprint

Light seven circuits in 30 seconds. Split up and stand on the gold lightning switches. A check mark shows which ones are covered. Hold all the switches together for 0.85 seconds to finish a circuit. Stepping away too early empties the rings. The next circuit uses fresh switches.

### Bun Brigade

Serve five buns per starting player in 36 seconds. Step into the circles to pick up and deliver automatically. On the left, bring dough to the oven. On the right, take a baked bun from the rack to the counter. Buns take 1.5 seconds to bake. Anyone can collect them. Split the team between the two jobs to keep orders moving.

### Meteor Guard

Defend the crystal through nine waves. Move your shield into the marked paths before the meteors reach the crystal. You can block any number of hits. Meteors speed up each wave and every third wave adds an extra one. Each miss costs a team life.

### Ghostlight Guild

Choose **Party vote**, start a session and pick **Ghostlight Guild** under **Co-op**. Clear Moonveil Manor in **30 seconds**. Each pair of hunters adds six wisps and one team life. The team also gets one starting life. Two or three players share two lives and hunt six wisps, then the crowned ghost. Move with WASD, arrows or the joystick.

1. Approach a ghost. Your flashlight automatically shines on the nearest one and freezes it.
2. Have a teammate step inside the glowing ring. Stay together until the ring fills. If you split up too soon, the trap resets. Freezing a ghost keeps it still, but its escape timer keeps ticking.
3. Split into pairs and watch the warning badges. The first wisps escape after nine seconds. Each new wisp gives you five seconds. **Each escape costs one team life** and sends that ghost to a new spot.
4. For the final catch, gather the number of players shown at the crown. Keep one person in the ring for 1.5 seconds. The crowned ghost escapes after six seconds.

Clear the manor for **3 points each**. Run out of lives or reach midnight and the team loses, earning **0 points**. Earlier scores stay intact. If fewer than two participants remain in the party, the hunt is canceled and doesn’t count as a loss. A reserved seat keeps its place and score, but its flashlight and trap stop working until the player reconnects. Late arrivals can watch and join the next round.

### The last eight co-op games

Click or tap the labeled buttons. On a keyboard use **1–4** or **Space, E, Q, R** in order. On a controller the same actions are **A, B, X, Y**. Use movement controls in Moving Day, Dragon's Pantry, Flock Together and Return to Sender. The other four games move automatically or use a selection cursor.

| Game | How to play |
| --- | --- |
| **Moving Day** | Grab separate handles with **1**. Walk together, pivot around a stationary friend or use **2** to turn. Deliver four pieces per truck bay to matching rugs in 60 seconds. Three bumps send a glass cabinet back to the truck. |
| **The Usual Critters** | **1** shares a private clue. Compare the animal, hat and item. Click a suspect, use arrows or the D-pad, or cycle with **2**. **3** marks a suspect for friends. **4** votes or withdraws. Share every clue and agree on five arrests in 60 seconds. Three wrong arrests lose the round. |
| **Dragon's Pantry** | **1** rings a bell, loots the opposite chest or opens the cage. Dodge the fire, trade bell duty and bank loot at the bottom. Two thieves can carry a crown together. Meet at the exit within 58 seconds. |
| **Railway Ruckus** | **1** switches your fork to the train’s heart or gem. **2** stops for crossing traffic. **3** flags a missed lever. Deliver five routes within 60 seconds before the third accident. On two-stop trips the target changes at the crossing. |
| **Two Left Feet** | Press **1** for your first limb or **2** for a second limb when called. Alternate footsteps, block arrows, chop trees and balance on bridges. Use both feet together for pits and both arms for gates. Bring every knight home within 60 seconds. |
| **Mind the Gap** | Press **1** on **JUMP!** in your lane and **2** on **BRIDGE!** for the next runner. A friend covers your landing. Bridges expire, and a missed crossing costs a shared heart. Get everyone across 12 gaps within 60 seconds. |
| **Flock Together** | Hold the gate open by standing on its key. A friend uses **1** to call up to two sheep and leads them into the pen. Wake sleepers, calm rams before they charge and switch sides for each of five flocks. You have 60 seconds. |
| **Return to Sender** | **1** raises your shield on the green cue. Different defenders charge each return. Dodge shockwaves sideways and stand near downed allies for 0.8 seconds to revive them. Land eight hits within 90 seconds. Losing every defender ends the battle. |

A missing teammate keeps their seat. The remaining players can take over handles, clues, controls, lanes and defensive roles. In a duo you may need your partner to reconnect before you can progress. The clock keeps running.

## Lobby playgrounds

The title screen shares the village's moving leaves, bees, lamps, flowers and waterfall. On desktop, the lobby gives the village most of the window and moves the player list below the party controls when space is tight. In minigames the desktop controls sit beside or below the board to give the full map room to scale. Map dimensions, controls and movement rules stay the same. When you stop walking in the lobby, your adventurer turns to face you, blinks and breathes. Enable reduced motion on your device for a still idle pose.

Use WASD, arrows or the joystick to explore the island while the party gathers. Walk into the striped ball to kick it. The ball rebounds off houses and returns to the square if it gets stuck. The red spring pads launch you north. Stand on the two gold switches together, or leave the ball on one and step on the other. The gate to the little shrine opens for at least six seconds and stays open while someone is inside. Everyone sees the same playground, including a friend arriving late.

**A secret beyond the waterfall.** Kick the ball through the open gate. When the waterfall at the bottom turns pink and gold, anyone can walk into it to bring the entire party to **Starfall Observatory**. Play the rainbow piano together, hop between the two side rings or light all seven stars for a meteor shower.

**Two tunes open the center portal.** Match the numbered keys to the house and mushroom signs above the stars. Walk across **1 → 2 → 1** for the Village or **6 → 7 → 8 → 7** for **Glowcap Grove**. Play alone or take turns. The portal shows where it leads. Play the other tune to change the destination, then step into the center to take everyone through.

**Glowcap Grove.** Run through a spinning wind flower for a burst of speed. Light all five mushrooms to bring out the dancing fireflies. The star arch at the top takes everyone back to the observatory. If you return to the Village, the waterfall stays unlocked. The host can start a session from any of the three areas. Returning to the lobby after a session resets the village.

## Brink and rock throws

In **Brink**, build momentum and bump rivals over the edge. Steer back toward the center after contact. Every eight seconds the ice court contracts. The flashing band and arrows give two seconds of warning before the edge moves for one second. The tiles remain intact. After six contractions the court closes.

Eliminated in **Brink** or **Stay on the Platform**? Finished or given up in **Lantern Run**? Tap or click the arena to aim a rock. The server picks a random direction for each throw. For keyboard aim, use WASD or arrows to move the crosshair and press **Enter**. You have one throw every 4.5 seconds. Watch the incoming arrow and dodge the marked circle during the 850 ms flight. An impact pushes you along the arrow, and the white halo gives you 1.6 seconds of protection from other rocks. Rejoining preserves throws and cooldowns. Late spectators cannot throw.

## Jump Wheel

Watch the bar fill in the middle of the wheel. As soon as **JUMP!** lights up green, press **Space** or tap the wheel or **Jump now!** once. A short chime and a ring around the approaching symbol signal the same moment. You want to be in the air when the symbol reaches the bottom marker. Each jump lasts 480 ms.

Three misses put you out. Your button changes to **Boost**. Every eliminated player can boost once per passing symbol. Boosts stack with the wheel’s natural acceleration from the next interval onward.

The last jumper wins. Players who get their third ding on the same pass tie. Refresh restores your dings and your role. A mid-round arrival watches until the next countdown.

## Wind-up Rally and Dash & Duck

Both games support 2–12 players, late arrivals on the next round, and same-browser recovery.

| Game | Play | After elimination / scoring |
| --- | --- | --- |
| **Wind-up Rally** | Click or tap **Wind!** repeatedly for 10 seconds. Space, Enter and track taps do nothing. Each accepted wind adds 10 cm to the 8-second race. | Farthest toy wins. The server accepts up to 30 winds per second with an 8-tap burst allowance. |
| **Dash & Duck** | Auto-run. The obstacles approach faster and arrive closer together as the round goes on. **Up / W / Jump** clears orange hurdles; **Down / S / Duck** clears purple overhead bars. Act when an obstacle enters the bright timing zone before the white contact line at your feet. **Space does nothing.** Three dings eliminate you. | Move your targeting reticle with WASD/arrows or the joystick. Press **Enter** or tap **Speed up** to accelerate one runner’s obstacles by 0.5× per hit, up to 3× for the rest of the round. Shots recharge in 1.8 seconds. A hit protects the target for 2 seconds. Survivors tie at 75 seconds. |

Disconnecting never pauses the contest or protects a living character. Refresh restores your wind charge, hits, elimination and post-elimination role. The server chooses hits, movement, results and scores. Cooldowns keep every participant's actions bounded.

## Rocket Relay

Start with **A** and alternate **A** and **D** on the keyboard for ten seconds. On a controller, alternate the bottom and right face buttons (**A** then **B** on Xbox, **×** then **○** on PlayStation). The left and right arrow keys work too. On a phone, tap **Left** and **Right**. A highlight marks the next button, and each correct press adds ten meters of fuel. After launch, all the rockets fly in separate lanes for eight seconds. The farthest rocket wins.

## Draw the Pattern

Everyone gets the same three different outlines drawn from a circle, triangle, square, tree and five-point star. Start at the gold dot at the top and trace with WASD, arrow keys or the phone joystick. Your circle leaves a trail in your color. Returning to the dot after tracing the outline submits it. Use **Finish shape** or **Enter** to submit early.

Everyone draws the same shape for up to 15 seconds. When everyone submits or time runs out, a six-second gallery shows each person's trail over the outline and its accuracy score. Partial drawings count. Accuracy rewards covering the outline and keeping your trail close to it.

A fast finish earns **+1 drawing point per two full seconds left** if you cover at least 90% of the outline and earn at least 70% accuracy. Finish with six seconds left for +3. Automatic and manual finishes both count. Waiting for other players won’t lower your bonus. Speed points add to your three-shape average before ranking.

A large closed drawing of your own can earn **+1 creativity** in each gallery. Try a heart or a house and return to the dot. The server looks for an enclosed area that differs from the outline and ignores tiny loops and retraced lines. Each bonus adds one to your average accuracy before ranking. After three shapes, the highest drawing score wins. Your place determines your party points. A completely blank round gives everyone one point and names no winner.

## Field games

Move with WASD, arrow keys, the left stick, D-pad or phone joystick in all three games.

In **Stay on the Platform**, **Tile Takeover** and **Bite Hunt**, press **Space**, tap **Punch** or press controller **A** to stun the nearest rival within 64 units (one court tile). A hit stops movement, punching, painting and collecting for **0.8 seconds**. Stars show the stun. A mint ring protects the player for one more second after recovery. Every swing takes two seconds to recharge, even if it misses.

| Game | How to play |
| --- | --- |
| **Lantern Run** | Race across one of four branching courses in 45 seconds. A fall costs a second and returns you to your last safe tile. Finish or choose **Give up** to throw rocks at the remaining racers. Finishing sooner ranks higher. At the buzzer, active racers outrank players who gave up. Best progress decides places within each group. |
| **Tile Takeover** | Sprint across the fixed 16 × 10 court at 220 units per second, up from the normal 150. Each painted tile shows its owner’s color. Fresh paint is protected for 0.8 seconds. An opponent can then take the tile by occupying it alone. Shared tiles keep their owner. The most tiles after 35 seconds wins. |
| **Bite Hunt** | Gather crumbs (1 point), berries (3) and flying fireflies (7). Collected bites reappear around the meadow. The highest total after 35 seconds wins. |

## Pass the Fuse

The firecracker pops every six seconds. Carry it into another player to pass it. You run faster while carrying it. After a pass, you have a short shield and must separate before the other player can tag you back. Use WASD, the arrow keys or the joystick.

Each pop costs the carrier one heart. Start with three hearts for 2–3 players, two for 4–6 or one for 7–12. The last survivor wins. **Once out**, drag across the board with a finger or mouse. The arrows warn everyone before a gust pushes players in the direction of your drag. Only one gust can cross the board at a time.

## Last Ferry

Tap **Sun**, **Moon** or **Star**, or press **1**, **2** or **3**. You can change boats until the bell. A check mark confirms your private pick. If you miss the bell, you get a random boat. The busiest occupied boat sinks and everyone aboard loses one of three hearts. In a tie, the wave sinks the first tied boat in its path. Watch the arrows change direction after each crossing.

**Once out**, use those same buttons to place a visible ghost before the final two seconds. A boat can hold one ghost. It counts toward the crowd only if a living player boards. The last survivor wins. Players who lose their last heart together tie.

## Lighthouse Heist

Collect gems on the beach and bank them at the bottom dock using WASD, arrows or the joystick. Every extra gem slows you down. Take cover in the shadows of rocks and boats. Getting caught in the light costs one of three hearts and spills what you carry. The dock is safe. Look for a five-point ruby near the lighthouse in the final ten seconds.

**Once out**, tap a mirror button or press **1**, **2** or **3** for left, bottom or right. Follow the dotted line to see where the next reflection will strike. Each player can turn one mirror per sweep. The most banked treasure wins after 45 seconds or when everyone is out. You keep your banked gems even after elimination.

## Stack Shack

Tap **Drop**, tap the board or press **Space** as the gold marker swings over your roof. The crane speeds up every two floors. A miss or timeout costs one of three hearts. Build the tallest tower in ten drops. Centered landings break ties.

**Once out**, vote for a Loft, Greenhouse or Bakery. The Greenhouse has a heavy planter on one side. The Bakery has a narrower roof.

## Echo Orchard

Watch the fruit light up and repeat the tune by tapping the trees or pressing **1–4**. With a controller, read **A**, **B**, **X**, **Y** above the trees from left to right. Skip hollow fruit, even if you hear them play. If anyone gets the whole tune right, the next verse adds a note. A missed verse costs one of two hearts. Survive the most verses out of eight. Correct notes on your last attempt break ties.

**Once out**, take turns picking a ghost fruit during the reveal. It slips into the next tune as a hollow note.

## Deep Dive

You dive automatically. Deeper pearls pay more and take longer to bring back. When the shark appears, tap **Surface**, tap the board, press **Space** or press controller **A**. The warning bar and **BITE IN** clock give you 1.7 seconds before its jaws snap. Reach the surface by the bite to bank your haul.

If you’re still underwater at the bite, you lose only that dive’s haul. Banked points stay safe and everyone returns for the next dive. The most pearls after six dives wins.

## Patchwork Panic

Rotate the patch with the buttons, **A/D** or the left and right arrows. Tap **Stitch** or press **Enter** when it matches the hole. A wrong fit or timeout costs one of three hearts. Fit the most patches in eight tries.

**Once out**, vote for the next pattern with **Boot**, **Fish** or **Key**.

## Shutter Safari

Tap **Snap**, tap the board or press **Space**. You have eight shots and 40 seconds. Each photo scores all the animals inside the frame. A zebra scores 2, a gazelle 3, a lion 5 and a bird 7. The gold center strip doubles each animal’s value. Highest total wins.

**Once out of film**, whistle to call a rare bird for the remaining photographers.

## Player colors and music

Each color has a distinct adventurer. Look for the **YOU** label and pale ring under your character on the board. Each color belongs to one seat and stays reserved through disconnects. You can select an available color and lock it in while gathering or voting for the next game.

Open **Music** to set the volume, mute or choose a song. **Auto** keeps the lobby theme through the opening vote. Each game's theme plays during instructions, play, results and the following vote. The five-round breaks, festival and final standings use our original 16-second chiptune **Last Light**. Pick any of the 12 songs to change the music for the current game, lobby or leaderboard. Your browser remembers each pick separately. Select **Auto** to restore that theme. Music pauses when you hide the tab.

| Game | Theme |
| --- | --- |
| Party lobby and opening vote | Samurai X Theme |
| Five-round breaks, festival and final standings | Last Light |
| Stay on the Platform | Ghost Fighter |
| Jump Wheel | Mario Castle |
| Wind-up Rally | Full Metal |
| Dash & Duck | Banjo Peak |
| Draw the Pattern | Zelda Deku |
| Rocket Relay | Dragon Ball Z |
| Lantern Run | DK Racing |
| Tile Takeover | Hunter X Hunter |
| Bite Hunt | DK Walrus |
| Brink | Smash Yoshi |
| Pass the Fuse | DK Racing |
| Last Ferry | DK Walrus |
| Lighthouse Heist | Zelda Deku |
| Stack Shack | Banjo Peak |
| Echo Orchard | Smash Yoshi |
| Deep Dive | DK Walrus |
| Patchwork Panic | Mario Castle |
| Shutter Safari | Hunter X Hunter |
| Ghostlight Guild | Ghost Fighter |
| Switch Sprint | DK Racing |
| Bun Brigade | Banjo Peak |
| Meteor Guard | Last Light |
| Moving Day | Smash Yoshi |
| The Usual Critters | Zelda Deku |
| Dragon's Pantry | Mario Castle |
| Railway Ruckus | DK Racing |
| Two Left Feet | Full Metal |
| Mind the Gap | Dragon Ball Z |
| Flock Together | Banjo Peak |
| Return to Sender | Hunter X Hunter |

## Build and serve production

```powershell
npm ci --include=dev
npm run build
npm run start:prod
```

Open `http://127.0.0.1:2567` for a local production check. The production entry binds `0.0.0.0` and reads `PORT`; it serves built assets and game endpoints without Vite or development controls. `npm start` still runs local development on loopback. Stop either with Ctrl+C.

One Free Render service is described in [render.yaml](render.yaml). Its connected GitHub source, `main` branch and **After CI Checks Pass** setting were verified in Render on September 20. It was created through the dashboard, so changing this YAML alone does not update it. Read [deployment setup, $0 conditions and service operations](docs/deployment.md). Current public URL/revision and actual acceptance results belong in [verification](docs/verification.md).

## Develop, test and release

1. Work on `codex/test`, run the relevant local checks, then commit and push that branch. This runs GitHub CI without deploying the game.
2. Open a pull request from `codex/test` into `main`. The protected main branch requires the **`validate`** check to pass before merging.
3. Merge when the update is ready for players. The new `main` commit runs CI again; Render builds and deploys it automatically after all checks pass. Check the Render deployment result before treating the update as live.

[CI](.github/workflows/ci.yml) checks JavaScript, rules/session recovery, twelve-player play, Chrome/Edge gameplay and player colors, then builds and tests the production app. It uses the pinned Node version, a standard free GitHub runner for this public repository, and no paid resources, persistent caches or artifact uploads. Phone emulation does not replace real-device testing.

`codex/test` is a development branch with automated tests; it has no separate hosted game. Keep the single Free Render instance and its no-card safeguard. Merge releases between play sessions because deployments end in-memory parties and scores. After a release, merge the latest `origin/main` back into `codex/test` before the next change. See the [phone/family playtest guide](docs/playtest.md) for live checks.

## Refresh, disconnect, and rejoin

| Try this | Expected result |
| --- | --- |
| Refresh in the lobby or during play | Automatically restores the same identity, score, and current authoritative state; no second player is created. |
| Open **Local diagnostics**, then **Test a 3-second connection drop** | The actual game socket closes and retries after three seconds. A reconnecting badge appears; the other browser sees a reserved seat. Movement stops, but hazards continue. |
| Briefly interrupt the browser's network | The client detects a closed or stalled connection, displays recovery status, and retries automatically. The local drop button is the most reproducible local test. Turning off Wi-Fi alone does not interrupt loopback traffic. |
| Close a tab, then reopen this URL in the same profile | Saved credentials recover the reserved player while valid. Closing and reopening the whole browser works if its stored local data remains intact. |
| Refresh after elimination | Identity and score return; the player stays eliminated until the next round. |
| Refresh, disconnect, or leave as host | Start/stop controls transfer to another connected player. Rejoining does not take those controls back. |
| Click **Leave party** | Stops automatic retries, clears recovery credentials, and releases the seat. This also works during a simulated socket drop via an authenticated HTTP request. If the entire network is unreachable, the server releases the seat at expiry. |
| Return after the reservation expires | Explains that the seat or party is unavailable and lets you join by code as a new player, if there is room, or create a new party. |
| Stop and restart `npm start` | Existing in-memory parties and scores are gone. Clients explain that the previous session ended and offer a new party. |

Unexpected disconnects reserve seats for **two minutes**, counted from server-side detection. Reserved players count toward the twelve-player limit. Each player keeps their identity and chosen color through recovery. Nicknames and room codes are not recovery credentials. Recovery uses a separate rotating secret saved only in that browser profile; it never appears in invitation links or routine logs. Clearing site data or using a different browser loses that identity.

Startup waits up to 90 seconds for a slow/waking host, using short health attempts. You can cancel joining or rejoining immediately. This wait does not extend an existing seat reservation or resurrect a party after restart. Render can show its own loading screen before our page loads; app feedback begins only afterward.

To exercise reservation expiry quickly, stop the server, then start with a five-second reservation:

```powershell
$env:RECONNECT_SECONDS = '5'
npm start
```

Create a party in Chrome, keep Edge connected, close Chrome's party tab for more than five seconds, then reopen. To restore the default, stop the server and run:

```powershell
Remove-Item Env:RECONNECT_SECONDS
npm start
```

## Verification and diagnostics

```powershell
npm run check
npm test
npm run test:browser
npm run build
npm run test:production
npm run test:twelve
npm run test:expiry
```

- `check` checks syntax for all project JavaScript and rejects project TypeScript source.
- `test` runs focused rules, input, recovery and real local HTTP/WebSocket session tests, including 100/250 ms added socket RTT. These do not require the development server.
- `test:production` verifies the built server and browser flows (build first); `test:expiry` separately spends the full ordinary 120-second reservation wait.
- `test:twelve` runs twelve independent SDK players through capacity, recovery, simultaneous movement, a full round and replay on its own local server (port 2584). Setting `PLAYTEST_URL` explicitly targets an authorized HTTPS deployment instead; it creates one temporary party and leaves afterward.
- `test:remote` requires an authorized HTTPS `PLAYTEST_URL` and checks the basic Chrome/Edge loop, twelve-player layout and recovery, and disbanding into a fresh party. It uses temporary isolated test players.
- `test:browser` launches installed **Chrome and Edge** in headless mode, starts its own server on port **2579**, and uses a separate port **2580** for restart testing. It does not control your everyday browser profiles. Keep those ports free. Playwright is included; no global tooling or interactive login is needed. Browser overrides `TEST_HOST_BROWSER` and `TEST_GUEST_BROWSER` are available, but record any change from two different browsers.

Browser tests accelerate countdowns and reservation expiry. Normal gameplay defaults stay unchanged. See [docs/verification.md](docs/verification.md) for the recorded results and what remains unverified.

The development-only **Local diagnostics** panel displays frame rate, application ping round-trip latency, recovery status, simulation callback cost, pending inputs, and listener/scene counts. Movement is simulated at **30 Hz**, sent as **20 Hz** state patches, predicted locally, and interpolated for remote players with a **100 ms** display delay. These measurements are for diagnosis, not an internet performance guarantee.

## Development and troubleshooting

One Node process runs Colyseus and the Vite middleware on the same origin and port. Hot reload is intentionally disabled so a file edit does not interrupt a party or compete for the game WebSocket. Refresh after browser edits. Restart `npm start` after server/shared-rule edits; restarting clears all parties.

| Symptom | Next action |
| --- | --- |
| Port 2567 already in use | Stop the previous process, or set `$env:PORT = '2568'` before `npm start` and open that printed URL. |
| Party full | Twelve connected or reserved seats are occupied. Have someone leave explicitly or wait for expiry. |
| Another tab is active | Use that tab, close it and click **Try this tab again**, or use a different browser/profile for a second player. |
| No movement | In the lobby or during a round, use WASD/arrows or enable Touch controls and drag. Spectators cannot move. After elimination, follow the role instructions for the current game. |
| Reconnecting persists | The host may be waking or unavailable. Cancel if needed; after expiry, join again or create a new party. |
| Browser needs secure features | Use HTTPS and a current browser with Web Locks. An ordinary HTTP LAN URL is not equivalent to loopback testing. |
| Browser tests cannot launch | Install desktop Chrome and Edge, or explicitly configure available Playwright browser channels. No browser download is needed on the verified machine. |

Optional server settings include `PORT` (default 2567), `RECONNECT_SECONDS` (120, positive up to 600), `VOTE_MS` (5000), `INTRO_MS` (24000), and `COUNTDOWN_MS` (3000). Only the server can change them. No `.env` file is required or loaded automatically.

Source: [JacobHawkins/kottabos](https://github.com/JacobHawkins/kottabos), with development on `codex/test` and releases on `main`, published with the owner's authorization. Layout and decisions are in [docs/architecture.md](docs/architecture.md); contributor instructions are in [AGENTS.md](AGENTS.md). The lockfile and original brief are preserved.

The phase specification is [instructions/NEXT_MILESTONES_WEB_AND_MOBILE.md](instructions/NEXT_MILESTONES_WEB_AND_MOBILE.md); implementation evidence and pending human/device checks are in the verification record.

## Current boundaries

PlayBlast has 30 minigames, keyboard, mouse, touch and standard gamepad controls, color-coded adventurers and proportionate pilot request/room limits. Parties live only in server memory. There are no accounts, cross-device recovery or crash persistence. Free hosting can sleep, restart or suspend at quota exhaustion.

The first hosted computer + real-phone playtest passed by owner report. Twelve-person play, network switching/background suspension, and a friend on another network remain pending. Automated twelve-client checks, browser emulation and owner-reported experience are recorded separately. Use [the playtest sheet](docs/playtest.md) for broader coverage.
