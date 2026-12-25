# Puzzle levels and jokes in a platformer

From a platformer whose first hard levels were not hard, only annoying, and its later puzzle world, where people had to think.

## Annoying is not hard

- **Hard** asks for a plan or a move the player can get better at. **Annoying** takes control away and lets them wait or repeat: a fan that never stops, one perfect jump with no way back, a platform that crumbles while they collect, a vehicle they can't leave.
- Turn the annoyance into a decision. The fan got a lever: off to pass, on to ride it.
- **Every force needs an off switch, a rhythm or a way back.** Look at each spot and ask what happens after a miss. If the answer is "stuck" or "the same perfect jump again", rebuild it.
- Vehicles have an exit (hold back to hop out), wait where they were left and can be entered again. Otherwise everything beside the track is lost for anyone who wants 100 %.
- Crumbling floors hold long enough to pick up what lies on them and come back quickly.

## Few parts, many puzzles

- Ten levels came out of a handful of parts: levers that swap two colours of blocks, boxes to push and stand on, plates, timed doors, mirrors, belts. Teach one part alone, then combine two, then all.
- Show the state of everything the lever changes: closed blocks are solid, open ones stay as a dashed outline.
- **A way back that costs nothing.** A button (and a key) that returns to the last checkpoint without losing a life. In a puzzle that is an undo, not a punishment. Without it one box in the wrong corner ends the level.
- A box pushed into a corner must come free by itself (keep pushing and the hero throws it back overhead).
- **A checkpoint saves the state of the levers** as they stood when it was lit. Prove every checkpoint with that state, not with the start state.
- Best-time medals need more air in puzzle levels (15 % over the best known run instead of 2 %).

## Prove that the puzzle is needed

A run to the end shows that a level can be done, not that anybody has to think. Two of the ten puzzle levels could be skipped, and both had passed every other proof.

- **Take the puzzle parts out and let the solver try again,** room by room, from every checkpoint with its real lever state. It has to fail. If it gets through, print its path: that is the shortcut.
- The usual hole is **outside**: wall jumps up the outer wall of the house and over the roof. Make those walls of a material nobody can climb, and draw it differently (steel plates).
- Replace removed parts by dummies instead of deleting them. Other parts refer to them by position in the list, and the check crashes or tests a different level.
- Not every hit is a hole. A room where walking through flips two levers looks open once the levers are gone, because the state then never changes. Read the path before rebuilding.
- After every change to a wall or a coin, prove that level again completely and derive its times again.

## Helping the solver, not the level

- A failed proof has three possible causes: the level, the order of the stations, the ranking. Look at where the crowd stands first.
- Mirrors and other teleports break "distance to the goal": no walking path leads there, so all states look equally far. Rank by distance to the nearest mirror instead.
- Puzzles need longer waits and a bigger crowd than running levels.
- Collecting everything through several floors needs a tour written by hand. Two coins that only a strange detour could reach were moved onto the way: a coin the script can't sensibly reach annoys people too.
- Keep an old recording that still replays when a new search fails for a side condition.

## Jokes that stay funny

- Lying signs ("Do not press" on the lever that is the way on), a lamp that grows legs and runs, a banana skin that slides you under the low ceiling, a door that is none.
- **A joke never costs a heart** and never throws progress away. A test checks it.
- Few of them, never the same joke at the same kind of spot. The best ones help whoever falls for them.
