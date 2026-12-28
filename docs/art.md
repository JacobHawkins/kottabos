# PlayBlast pixel art

The island uses a 16-pixel terrain grid, stepped indigo outlines, olive leaves, red clay and warm cream highlights. [Village proportions](https://zeldauniverse.net/2024/05/14/medlis-melodies-the-perfect-simplicity-of-kakariko-village/) and [movement timing](https://www.zsr.gg/alttp/tech/movement) in the original SNES *A Link to the Past* informed the style. The maps, characters, icons, display type, sound cues and Last Light were created for PlayBlast. The playlist also includes owner-supplied recordings.

## Edit and export

Use [Pixelorama 1.2.4 for Windows](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.4). The 64-bit ZIP used here matched the official release asset SHA-256 of `8ce63c264338b88fd36527f8edb3b7f6bba614d92451efc406ef7ce45b41da85`. The portable editor lives outside the checkout. It is optional for developers and absent from CI and Render.

Open a project from [art](../art/) and import [Orchard.gpl](../art/Orchard.gpl) in the palette panel. Keep transparency, layer order, canvas size and the crew's tagged frame order. Use nearest-neighbor sampling. Preview movement with the timeline, then save the project. In the export dialog, use PNG at 100%, no crop, visible layers and a single column of frames. The four village layers separate paths and water, gardens and lights, buildings, and the canopy.

To export a saved project from PowerShell in the repo root, change `$name` to the base name below. Inspect the result before replacing the game asset.

```powershell
$editor = "$env:LOCALAPPDATA\Tools\Pixelorama-1.2.4\Pixelorama-Windows-64bit\Pixelorama.exe"
$name = 'crew'
$source = (Resolve-Path "art\$name.pxo").Path
$out = Join-Path $env:TEMP "$name-$([guid]::NewGuid()).png"
$argsForEditor = @('--headless','--quit','--','--size','--framecount','--export','--spritesheet','--output',"`"$out`"","`"$source`"")
Start-Process -FilePath $editor -ArgumentList $argsForEditor -Wait -WindowStyle Hidden
Get-Item $out
Copy-Item -LiteralPath $out -Destination "client\assets\pixel\$name.png"
```

Run `npm start` and refresh the browser. Review the selector, walking and foot contact in the lobby, and check both orientations on small screens. Commit the source and [runtime PNG](../client/assets/pixel/) together. The CLI’s `--json` metadata is unnecessary for the browser. Pixelorama's headless renderer can print shader and timeline connection warnings on Windows. Check the image dimensions, transparency and frame order.

| Project | Runtime PNG | Contents |
| --- | --- | --- |
| crew | 384 × 1200 | 50 timeline frames of 384 × 24. Sixteen 24 × 24 costumes per frame in [player color order](../shared/constants.js). |
| greeters | 80 × 960 | Two 40 × 40 smiling greeters per row. The 24 frames play at 8 fps. The orange greeter waves half a cycle after the cyan greeter. |
| village | 288 × 192 | 16 × 10 playable tiles plus one tile of padding on all sides. The runtime scale is 3. Switches, springs, gate, ball and water overlays use [village coordinates](../shared/lobby.js). |
| tiles | 128 × 80 | Four 16 × 16 sandstone variants, three fractures and ice on the top row. Below are two 64 × 64 water patterns. |
| icons | 80 × 48 | Five columns of 16 × 16 icons in game order followed by book, gamepad, music, copy and arrow. |
| title, cup | 148 × 48, 20 × 20 | The PlayBlast title and its matching starburst for the favicon and header. |

## Motion

The title's first frame shows both greeters smiling. [Title effects](../client/title.js) twinkle over the glints in the 148 × 48 logo and share the lobby's [scenery](../client/village-scenery.js). Keep the glint coordinates in sync when editing the logo.

The foot anchor is (12, 22) in each 24 × 24 costume. Select a row and use the seat index as the column. [The pose player](../client/crew.js) uses zero-based rows. CSS also uses these rows in previews and standings. Idle blinks are staggered. Reduced motion freezes decorative loops while keeping essential cues and positions current.

| Rows | Facing or action | Sequence and timing |
| --- | --- | --- |
| 0–15 | Down, up, right, left in groups of four | Idle, blink and two steps. Walk offsets 2, 0, 3, 0 at 110 ms. Blink lasts 130 ms every 3570 ms. |
| 16–31 | Same directions, running | Same step order, 72 ms per frame |
| 32–39 | Jump, fall, push, knockback | Two frames each at 190, 100, 120 and 90 ms respectively |
| 40–45 | Stun, throw, victory | Two frames each at 150, 160 and 210 ms respectively |
| 46, 47 | Out, duck | Held for the action |
| 48, 49 | Lobby inhale and blink | The hood and shoulders rise one pixel for 900 ms of each 2.2-second cycle. Rows 0 and 1 hold the resting pose. |

The [field scenes](field-art.md) use cached pixel drawings with live gameplay overlays. The last eight games share a 5 × 7 bitmap alphabet in [field-surface.js](../client/field-surface.js). Its text origin is the center of the label. The [ballot icon sheet](../client/assets/pixel/team-icons.svg) holds eight original 24 × 24 emblems in two rows, ordered from Moving Day to Return to Sender. Edit [Last Light](../art/music/brink.js) and run `node art/music/brink.js` to regenerate the leaderboard’s 16-second WAV. Web Audio cues in [music.js](../client/music.js) use the same mute and volume settings.

## Starfall Festival

The village waterfront turns into a night stage at the end of a session. [Festival village](../client/festival-village.js) draws the waterfront, audience, lanterns and lit stage. [Festival prizes](../client/festival-prizes.js) draws medals, crowns and the winged cup. [Festival view](../client/festival-view.js) choreographs the crew, podium, confetti and fireworks on the existing Phaser canvas. The same crew sheet carries player colors from the party into the celebration.

The [emblem sheet](../client/assets/pixel/prizes.svg) repeats the prize motifs in the accessible HTML captions and review. Keep its two rows in sync with the icon order in [finale.js](../client/finale.js). A co-op finale replaces crowns with hearts and a level team podium. Check that the rear crowd stays behind the actors and that tied winners have equal prominence. Reduced motion holds a settled pose and disables entrance animations. The existing leaderboard music continues through review.
