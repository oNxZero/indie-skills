# Watching a run: "show the solution" and the run of place 1

Lets a player see how a level is meant to be done, or how the best player did it. Works for every game with a deterministic simulation.

## Play it, don't film it

- Keep the pressed keys, not a video: pairs of keys and number of steps. A whole level is about 100 characters (the longest of 76 was 320), always sharp, and cannot disagree with the level.
- The run goes through the real simulation in the place of the player: same camera, same HUD. The own game waits meanwhile and goes on exactly where it was.
- **Show the keys as they are pressed.** On a phone light up the real touch buttons, on a desktop a small row of keycaps. That is the part people learn from.
- Pause, slow, three seconds back, and one clear way out. No more controls than that.
- Offer it where people are stuck (pause, "lost") and start from the checkpoint they stand at, not from the beginning of the level.

## A solver's run teaches nothing

- A solver wins with ten taps a second. Calm the run down first: leave out or move key presses as long as the real simulation still wins without losing a heart, and count short presses as the most expensive.
- Test data: every shown run is replayed in CI against the level as it is built today. A harder setting can need its own run.

## The best run of a real player

- **Keep only the run of place 1,** one row per level. The server asks for the recording when the account leads a level and none is stored, so nobody else uploads anything and old best times get theirs on the next visit.
- What the server can check cheaply is the length: with a fixed step, steps divided by the step rate is exactly the time on the board. It does not have to replay (too slow for a small Worker).
- **The viewer's browser plays the run once in advance,** without drawing, and shows it only when it reaches the exit in that time. A made-up or broken recording ends in one short line, never in a run into a wall.
- Send a fingerprint of the level along. A rebuilt level makes old recordings run into holes, so they are not offered any more.
- Show it only while its owner still is place 1 with exactly that time.
- Name and time stay on screen the whole run ("Place 1: name in 0:42.31").
- **The way out leads back to where they came from:** from the leaderboard back to the leaderboard, from the level back into the own game. A level somebody has not unlocked can be watched, not played.
- Loading takes a moment. If the player presses "continue" meanwhile, the answer must not pull them out of their game.
- Recorded key presses are data about a person: one sentence in the privacy policy, with how long they stay.

## Check it with two people

Player A has a run and hands it in, player B watches it from the board and from the level, on desktop, phone and sideways phone. Then a broken recording, a slow answer, a reload while watching, and "again" at the end.
