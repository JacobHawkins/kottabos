# Painting the game arenas

| Moving Day | [Primrose Place](../client/moving-view.js) | Doors, truck bays and rugs follow the collision model. Paint furniture around its center and keep the handle badges aligned during rotation. |
| The Usual Critters | [Acorn Market](../client/critters-view.js) | Use the same wandering positions for art and taps. Keep private gold clues distinct from mint shared testimony. |
| Dragon's Pantry | [Embervault](../client/pantry-view.js) | Align fire, bell, hoard, cage and gate with the shared geometry. |
| Railway Ruckus | [Copper Canyon](../client/railway-view.js) | The train, signals, crossing warning and transfer signs use shared route fractions and brake timing. Shapes distinguish the two stations without relying on color. |
| Two Left Feet | [Tumblekeep](../client/knight-view.js) | Color the limbs for the assigned pilots. Show each call, the stride, the obstacle and the recovery pose from the same synchronized step. |
| Mind the Gap | [Skybreak Falls](../client/gap-view.js) | Keep the local runner above the runner they protect. The two cue windows and landing animations use the same gap deadlines as the server. |
| Flock Together | [Butterbell Farm](../client/flock-view.js) | Keep individual sheep poses, gate arrows and whistle range tied to the server's flock and selected pen. |
| Return to Sender | [The Sunken Colossus](../client/sender-view.js) | Keep the guardian, telegraphed fist lane, shield window, charge diamonds and revive meter in sync with the current shot. |
The [crew and village](art.md) use exported sprite sheets. The following scenes are drawn in JavaScript so course layouts, track profiles, lane counts and tile ownership follow the room. The game draws the scenery for these views locally.

## Working in pixels

[The shared paint helpers](../client/field-surface.js) reuse one Phaser canvas at half world resolution. A brush pixel covers two world units in each direction. Positions round when painted, leaving simulation and input coordinates untouched. A 32-unit lantern bridge occupies a 16 × 16 cell. A 64-unit takeover slab occupies a 32 × 32 cell. In the field games, add the arena padding before dividing world coordinates by two. The Phaser graphics overlays and the crew keep world units.

Edit flat colors, rectangle clusters and glyph rows in the modules below. In a stamp, one character represents one palette entry and a dot leaves the existing color visible. [Landscape helpers](../client/landscape.js) share the deep indigo outlines, cream highlights, gold trim, pillars, tree canopies and distant ridges. Use a seeded `scatter` sequence to keep the same plants and background details after rejoining.

| Game | Where to edit | What must stay aligned |
| --- | --- | --- |
| Lantern Run | [Lagoon and planks](../client/maze-view.js) | Draw from the selected [course](../shared/maze.js). Gild the exposed edges, keep junctions open and mark the whole finish cell. The course name selects the cached scene. |
| Tile Takeover | [Mosaic court](../client/field-view.js) | Each ownership change repaints one slab. The inset uses the owner’s color. The bright drying bar reads the server’s unlock deadline. |
| Bite Hunt | [Meadow and pickups](../client/field-view.js) | Keep tall flowers and butterflies on the banks. Center the cookie, berry and winged light stamps on the synchronized pickup positions. |
| Draw the Pattern | [Tablet and gallery](../client/pattern-view.js) | The board and review cards share the same tablet. Preserve the 448-unit ink and target paths when editing the 224-pixel artwork. |
| Jump Wheel | [Sunset temple](../client/rope-view.js) | The center meter fills to a green JUMP! with arrows. A matching ring tracks the jewel approaching the fixed bottom notch. Keep the jumper silhouettes below that mark and the boosters on their own step. |
| Wind-up Rally | [Hills and spring carts](../client/arcade-view.js) | Use `windTrackY` for the rails, wheel contact and riders. The lineup determines the cached track colors and heights. |
| Dash & Duck | [Canyon](../client/arcade-view.js) | The arrow direction identifies the action. Keep the cue zone, white line and runner feet tied to the [shared timing functions](../shared/arcade.js). |
| Switch Sprint | [Sparkworks](../client/switches-view.js) | Use the shared socket positions. The check marks and charging rings reflect server occupancy and hold time. |
| Bun Brigade | [Buttercup Bakery](../client/bakery-view.js) | Align station signs and pickup rings with the shared station centers. Use the oven deadlines for the flying buns. |
| Meteor Guard | [Starfall Keep](../client/meteors-view.js) | Place the arrows at the crystal boundary and draw shields at the server's interception radius. |
| Rocket Relay | [Planets, lanes and rocket](../client/rocket-view.js) | Keep the pilot centered in the window. Draw exhaust behind the hull, using the same distance scale for all racers. |

Paint permanent features only when entering a scene or changing its dimensions or lineup. The brush’s `copy()` stores the finished background and returns a function to restore it before drawing moving objects. Use `sceneryFrame` for staggered decorative loops. It freezes those loops when the player prefers reduced motion. Moving hazards, pickup locations and timing markers still follow play.

To preview an edit, run `npm start`, open the party in two separate browser profiles and choose the game by vote. Refresh after a client edit. Check the smallest phone view for obscured cues and check a crowded lineup before changing lane or marker proportions. These modules need no export step.

The [Starfall Festival](art.md#starfall-festival) also uses a low-resolution stage. Its 384 × 216 art fills the 768 × 432 game view. Check the handoff from a game with a different arena size. The village stage must cover old actors, rocks, rope and court markings. Verify the two-player and twelve-player layouts, shared podium, portrait captions and landscape controls. Start any round, finish it and choose End game to preview a short ceremony.
