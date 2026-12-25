# Action and physics games in the browser

From building and rebuilding seven games (platformer, artillery, minigolf, 8-ball, snake, stickman fight, word bomb). The first versions worked, passed their tests and still felt flat, laggy and far too hard to the first person who played them. This is what turned them around.

## Fun first

- **Ask why the core minute is flat** before polishing. Agents graded their own games 8 of 10 while players found them dull. Details around a weak core don't help; replacing the core did (flat minigolf became real 3D with height and spin, tanks became bodies that fly and slide).
- Feel before features: weight, anticipation, impact, follow-through, a sound on contact, a camera that helps.
- Within 10 seconds a stranger knows: what do I do, whose turn is it, what just happened, why did I win or lose. Fix doubt with highlight and motion, not with a paragraph.
- **Teach by doing.** One big hint at a time, ticked off when done, skippable, offered only to new players. A fight with five buttons became understandable with three.
- A known game is a reference for how good it should feel, never something to copy: own names, art, levels, items and sounds.

## Difficulty for hands, not scripts

- A solver proves a level is possible, not that a person can do it. An agent that has tested a game has not played it.
- Write a clumsy player: 250 ms reaction, input 80 ms early or late, sloppy angles, no lookahead. Run it 20 times a level, print hearts lost and success rate, and tune levels and bots with those numbers. For bots, aim for a clumsy person winning about 70 % on easy, 30 to 40 % on normal and 10 to 15 % on hard.
- Keep solver runs as test data and replay them in CI, also with a weaker hero, so a physics change that breaks a level fails a test.
- Forgiving input: coyote time, jump buffering, soft return to firm ground, help after three mishaps at one spot.
- After the numbers, a person still has to play it. Say so in the report.

## Levels that are more than running right

Two dozen first-draft platformer levels got the same verdicts: just run right, all levels feel alike, every boss is wait and jump on its head, no way to lose. What the rebuild did:

- **One idea and one verb per level.** Write the level list first as a table: name, the one thing only this level has (floors you smash through, a tide that rises and falls, an avalanche from above, three keys in any order, a train with low tunnels), the move it needs. Two rows that read alike are one level. Vary the direction too: down, up, across, back to where you started.
- **New movement before new scenery.** Each world teaches one move (slam, rope, dash), the last world needs all of them in a row. One extra button is enough when the situation decides what it does: near a ring it is the rope, with an arrow it is the dash, in the air it is the slam. Show on the touch button which one it is now.
- **Measure the moves, then build with the numbers.** Print the furthest and highest reach of every move and every pair of moves, and keep gaps below that with room to spare. A gap nobody could jump had shipped because its width was typed by feel.
- **Draw levels as text maps,** one letter per tile. A person can read them, a diff shows what changed, and a script renders every level as one long strip. Look at all strips next to each other: sameness jumps out there, not in play.
- **Shortcuts.** Run the prover once with the stations of the intended way left out. It found three levels where you could walk over the roof and skip the whole house. Shortcuts built on purpose are good: hidden, harder than the way, proven to save time.
- **Show how far it is.** A thin bar from start to door with the checkpoints on it and the figure as the marker: top on a desktop, bottom on a phone. Measure along the way, not left to right, or it runs backwards in levels that climb.
- **Puzzles, forces that annoy and jokes:** `puzzle-levels.md`.
- **Bosses have a pattern to read:** a warning you can see, an attack to dodge, an opening that needs this world's move (a catapult, a weight on a rope, a button on its side), and it changes after each hit. Name and hits left belong at the top of the screen, not over a head that leaves the picture.
- **A way to lose.** Hearts, then a few lives, then a "lost" card with restart, an easier setting and the map. Easy keeps endless lives, and the difficulty text says so.
- **Pickups are taken when the pictures touch.** Make their box at least as big as the picture, danger a little smaller than its picture. When players say the hitbox of the coins is bad, the box is usually smaller than the coin.
- **A script checks what eyes miss:** things that should stand but float, a coin inside a door, a lamp hanging through spikes, a walker over a gap.
- **New outfits have a new silhouette.** A recolour doesn't count as new, the same as with chess pieces.

### Proving every level

- Search with a crowd: keep the best 40 to 600 states each few steps, ranked by walking distance to the next station (not straight-line distance), spread over many places so they don't all wait at one wall. Seconds per level instead of minutes.
- Prove more than the end: with the bonus item, with everything collected, with a weaker hero, on every difficulty, and from every checkpoint.
- A failed proof is a question, not a verdict. Two "unreachable" coins were only tried in an order nobody would choose; levels with several floors got a hand-written tour. A real gap shows as the crowd stuck at the same spot at every width.
- Replay the recorded runs in the real page and take pictures along the way. That shows every room in play, not only the start.
- Old recordings played on a changed level fall into holes and look like bugs. Record again before judging pictures.
- A new rule in the simulation (a box, a lever, belts that give speed) can break old levels too. Replay all recordings against the old and the new code and prove only those that differ.
- Speed belongs to the player: a belt that makes the hero faster but drops the speed on the jump gets reported as a bug. Whatever pushes on the ground carries into the air.

## Smooth on weak machines

- **Measure in the worst case:** software rendering, big window, `deviceScaleFactor` 2. `scripts/frame-audit.mjs` prints frame rate, gaps and script time per frame. One 3D game ran at 3 fps there and nobody had noticed; it reached about 40.
- Measure one browser at a time (`flock` when several agents share a machine), old and new version back to back. Numbers taken under load blamed the wrong game.
- Usual causes, in the order they paid off:
  1. The whole picture redrawn every frame. Put still things (sky, ground, table) on their own canvas, painted when they change. Paint a scrolling world ahead in strips.
  2. Too many pixels. Cap the canvas at about 2.5 million, less for 3D, instead of a blind pixel ratio of 2. On big desktop screens with density 1 the cap has to go below one canvas pixel per CSS pixel, or it does nothing there.
  3. Quality that adapts too late. React by time (half a second of slow frames), not by frame count: 50 frames are 17 seconds at 3 fps. Change it once, not up and down.
  4. First-use hitches: prepare sprites, shaders and sounds before they are needed.
  5. A resolution or quality change that rebuilds everything in the middle of a run: a hitch of 100 to 500 ms, worse than the slowness it cures. Change it behind a fade or between levels, and mid-run only when the game crawls (gaps over 45 ms).
  6. Still things painted by rule again each frame (a room's wall with its shade: 21 → 8 ms). Paint them once into cells of 512 device pixels, draw only the lamps that swing.
  7. Pictures the browser decodes again and again: turn sprite sheets into `ImageBitmap`s at load.
  8. `shadowBlur`, `filter`, `backdrop-filter`, scene-wide gradients, new arrays and closures every frame.
- **Slow scenery pays by its cost.** Water that drifts ten times a second cost 30 to 100 ms per repaint on a weak machine. Measure the repaint and let it use a seventh of the time at most; when it is dearer than about 45 ms it rests. A countdown ring needs 20 updates a second, not 60.
- **Scrolling between pixels** looks smoother at 60 Hz, but costs about three times as much without a graphics card. Ask WebGL for the renderer's name, start with whole pixels on a software renderer, and make it the first thing to go when frames get slow.
- **Games made of HTML lag through layout, not drawing.** See "Layout storms" in `web-performance`; a board game went from 16 to 47 frames a second on a throttled phone without touching a picture.
- **Two profiles:** desktop size, and phone size with density 2 and `THROTTLE=4`. Desktop at 60 hid every problem the phone profile showed. Without a graphics card the second one is far slower than a real phone; use it to compare old and new and to find causes, not as a promise.
- Nothing is painted while nothing moves. Board games at rest cost zero.
- **"Laggy" at 60 fps** is movement: a fixed step without interpolation, or camera and figure interpolated differently. Springs must not depend on the frame rate.
- What the player holds (cue, cannon, ball) follows the hand 1:1 and never shakes. Shake only on real impacts, short and small.
- **A ball rolls by the way it covers.** Turn it each picture by distance divided by radius, around the axis across its path. A spin animation beside the movement looks fake at once. A fast ball turns so far per picture that its pattern flickers: blend a few in-between turns.
- Text on moving things (ball numbers): draw it sharp and centred at the final size; scaled and rotated bitmaps look broken.
- "Buggy" comes from input: held keys, pointer lost outside the window, second finger, blur, resize mid-move, hidden tab, leaving and coming back. Try them all.
- **Aiming with a mouse** (cue, cannon, putter): keep the aim when the pointer crosses the table on its way to a button, let the right button or Escape take a pull back, count the whole way of the hand, and give soft shots room: half the pull is about a quarter of the speed.

## Replays and endings

- The server simulates a shot once; the client replays it with the same code and then takes the server's state.
- **Never decide "is this new?" by comparing sequence numbers across games.** After a rematch the counter started again, so the client thought it had seen the shot and moves just appeared. Compare with something that belongs to the game (its shot count), reset on a new game, and test three matches in a row in two browsers.
- **The result waits for the picture.** A "you won, +chips" message two seconds before the last shell landed spoiled the ending. Give each game one hook (`settled()`) and hold the reward message until it says yes.
- Help the player read the table: the balls you may hit stay marked for about six seconds, not one.

- Players watching a solution or the best run: `watching-runs.md`.

## Two players online

- Lockstep with rollback: both browsers run the same deterministic simulation and exchange only inputs, over WebRTC with the room as relay fallback. Use only `+ - * /`, `sqrt` and your own sine; `Math.sin` may differ between browsers.
- **A direct WebRTC connection tells each player the other's IP address.** Fine between friends with a private code, not with strangers from a public list. Use the relay in public rooms.
- Compare a state hash on both sides, and play whole levels with two real browsers, once direct and once relayed. Testing only the start of a level proves little.
- A recorded run only replays online when its inputs fit the online step (one online frame was two simulation ticks). A failing replay can be the recording, not the game: check that first.
- The clients decide the result, so pay little or nothing for it, or require two equal reports.

## Speedruns and solo boards

- Time is the number of simulation steps, so pauses, slow pictures and loading cost nothing.
- The server hands out a token at the start and refuses a run that claims more time than has really passed, or less than the lowest believable time per level. Keep the level list and floors in one data file and let a test fail when server and client differ.
- A level that changes invalidates its old times. Reset them under the same level id and derive the new lowest believable time from the new best run.
- Say "world record" only when the run is first on the board; otherwise name the place.
- Categories carry the names players see in the game, not "World 1".

## Art that doesn't look generated

- What gave it away: circles and boxes passed off as things, one uniform black outline, googly eyes on objects, evenly scattered dots, identical objects in a row, glow as decoration.
- What worked: build shapes in Blender so form, overlap and light are right, turn them into drawn-looking sprites, few chunky parts, one silhouette that reads at 40 px, warm muted colours, a hazy background with less contrast than the play layer.
- One light direction, one line style and one palette per game, written down in a file every agent reads.
- Composed scenes: big shape, middle shape, small detail, empty space, placed by hand.
- Give picture files a version in their address, together with the code that knows where each sprite lies. A new layout read from an old cached sheet shows cut-off or wrong pictures.
- Check special spots by eye: narrow rooms, lying pipes, the edge of the world, things that hang when nothing is above them. Lamps, balloons and rings are placed by rule, and the rule fails there.
- Mirrored sprites mirror their lettering. Keep signs out of anything you flip.
- Judge at real size on desktop and phone next to the site's best game, name the three worst things, fix them, repeat.
- Typing needs life too: letters that land, a figure that reacts.
- Sounds: `game-sounds.md`.

## Phone

- Counters over the game are the first thing to leave the screen. Test the level with the most counters, the most lives and a 360 px phone, and measure each box's right edge instead of trusting the picture.
- Hints move down when the counters need a second row, and never cover the thing they explain or a boss.
- A dialog with a picture loses its buttons on a sideways phone (390 px high). Drop the picture there.
