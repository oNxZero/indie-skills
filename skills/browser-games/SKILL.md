---
name: browser-games
description: Build and run a multiplayer browser game site (Durable Object rooms, bots, ratings, play-money chips, solo games in a lobby window). Covers latency (broadcast before bot search and database writes), bot timing, turn clocks, betting without hurry, result screens, rematch, ratings, wallets with buy-ins and cash-out, payout tests that conserve chips, bets between players, look pickers, retiring games, checking every game by playing it; plus action and physics games (feel, difficulty for human hands, smooth frames on weak machines, levels with one idea each, puzzle levels nobody can skip, proving levels, fair jokes, bosses, watching the solution or the best run, online for two with rollback, speedruns, art that doesn't look generated, sounds an agent can't hear). Use when adding or changing a game, bot, table, chips, reward, result screen, leaderboard, look picker, game art or sound, or when players report delays, lag, a game that is too hard or not fun, annoying sounds, wrong winnings or stuck tables.
---

# Browser games

Learned on a live site with board, card, casino, party and solo games: Cloudflare Workers, one Durable Object per room, D1 for accounts, wallets and ratings. The rules hold for other stacks too. Example texts are German where the site was.

## Speed is the product

- **Your own move shows at once.** Broadcast the new state first, give the event loop one turn so the send really leaves, then run the bot's search. Running the search before the broadcast made a placed stone appear 0.6 to 1.2 s late, worse on the real CPU. One fix in the room host applies to every bot game.
- **The result never waits for the database, but always for the picture.** Send the end state and the result card first and rating changes and rewards in a second message after the database writes. Where the last move is animated (a shell in flight, dice under a cup), hold every message that gives the result away until it has landed: "you won" before the hit spoiled the ending.
- Bot "thinking" is a short, varied pause counted from the player's move (about 0.4 to 1.5 s), never added on top of the search time.
- Pauses between hands or turns exist only when a person needs them: a 10 s rebuy pause after a bot went bust helps nobody. Pause only for a connected human who can act on it.
- Measure per game: click to own piece visible, bot reply time, game end to result visible. Write the numbers in the report.

## Tables and bots

- Tables against bots start immediately; the setup screen offers bot level and options, nothing else.
- Against a bot, the result card says "Play again", not "Accept rematch" (bots auto-request rematches; the label must not show that plumbing).
- A deploy restarts every open room. Persist what must survive (seats, stacks, held stakes) in Durable Object storage and settle or refund it on wake.
- Bot names and banter are the site's voice; buttons, rules and legal text stay neutral.

## Clocks and hurry

- **A turn clock protects a waiting person.** One person alone against bots has no clock: thinking, a phone call or a coffee must not cost a move or the seat. As soon as a second person sits there it runs. One function decides this for every game. Chess against a bot offers "without a clock" as the default.
- **Betting is never a race.** Blackjack that deals two seconds after a chip went down is annoying to play. Every change of the bet gives new time up to a limit, and the cards come at once when everybody has pressed the one big button. Changing the bet takes the "ready" back.
- The bar of a clock is full when the clock starts. Send the start along with the deadline; a bar measured against a fixed length did not start full.
- **"Same again" does what it can.** Bet 20,000 before and 10,000 left: the button bets the 10,000 and remembers the wish. The same for typed amounts and big chips: fill up to the limit instead of refusing. Add "Max", and bigger chips for bigger stacks, so nobody clicks twenty times.
- A click that is still on its way must not be undone by the answer to the click before it. Keep what was clicked until the server has it too.
- **Taking a clock away uncovers what hung on it:** bots that stop when no person acts for three minutes (somebody who is out and only watches then sees a frozen game), rooms that expire, help texts that mention seconds. Search for everything the timer kept alive, and test a table where the person only watches.

## Ratings

- Elo-style K of 48 provisional, 32 normal, 24 from 1800. A gain of 8 per win reads as "not worth it" to players.
- Bot games count fully, but cap the rating a bot can give away (a gap rule) so nobody farms a weak bot.
- New accounts can be unrated for their first minutes; say so in one short line where the toggle is.

## Play-money chips

- Chips are play money with no cash value: never sold, never bought, never exchanged. Say it once, in the legal page, not under every button.
- **Buy-in:** sitting down at a chip table asks how many chips to bring (a picker with presets and a free amount, remembered per table type). Never seat people with a silent default stack. Practice (bot) tables ask too, with free practice chips that never touch the wallet. One short line says what you have ("You have 5,000 chips"), never a paragraph.
- **Top-up** while seated, up to the table maximum and the wallet.
- **Cash-out:** standing up, leaving, a dropped connection past the grace period and a closing room each return the exact stack once. Test each path.
- After leaving, the lobby re-reads the wallet after a short delay too: an immediate read can beat the server's cash-out and show the old balance, which players read as "my win is missing".
- Show amounts as the change ("+2,000") or a full number; never a balance cut off with an ellipsis.

## Payout tests

- Table-driven tests for every rule: blackjack natural 3:2, 1:1, push, double, split (and split aces), insurance, surrender, dealer blackjack; every roulette bet against geometry (36/n - 1); poker side pots, split pots, odd chips, uncalled bets.
- Round-trip tests: wallet before = wallet after + net for many rounds; one cash-out; stake freed. Practice tables never touch the wallet.
- Compare the displayed win with the stack change in a browser run, not only in unit tests. Wording traps: "You win 60" (whole pot) next to "+40" (profit) confuses; a banner that says "A and B split" when they won different side pots is wrong.

## Bets between players

- The host sets an optional stake; the other player sees it before sitting and accepts by sitting. Both stakes are held at game start, the winner takes both, a draw returns both, resign, timeout or abandonment lose.
- No bets against bots (chip farming). Refuse it server-side, not only in the UI.
- **Ways out of a lost bet that players will find:** the host kicks the opponent or removes them just before losing, someone leaves in the moment the game ends, a bot is swapped out so the game no longer counts for the rating. Decide for each: a running game with a stake or a rating can't be ended by the host, leaving is a loss, and removing the bot counts as giving up.
- Every path conserves chips, including a restart mid-game. Test win, loss, draw, resign, timeout, abandonment, short wallet, bot table, rematch.

## Look pickers (pieces, stones, boards)

- One picker component for every game: same tiles, same sizes, same order (pieces, then board), each tile a live preview on the currently chosen board. A game with its own variant (extra hints, other backgrounds, a narrower popup) looks like a mistake.
- Names only: one or two words ("Standard", "Modern", "Club"). The default is first and is called "Standard".
- A new set means new shapes. A recolour of the same pieces is not a new design, and people notice.
- Boards and stones in classic games look like real objects (wood, slate, marble, felt), not arcade art. Party and action games are the opposite: cozy and drawn, not realistic (`references/action-games.md`).
- Preview stones drawn while picking must be cleared the moment a game starts.

## Action and physics games

Read `references/action-games.md` before building or reworking one. The short version:

- Passing tests and a solver's run don't make a game fun or fair. Tune with a clumsy simulated player, then have a person play it.
- Every level gets its own idea and its own move; bosses get a pattern; there is a way to lose. Prove each level with a script and look at pictures of all of them side by side.
- Hard is not the same as annoying: forces need an off switch, puzzles need a free way back, and a script has to fail once the puzzle parts are taken out (`references/puzzle-levels.md`).
- Measure frames in the worst case with `scripts/frame-audit.mjs` before calling a game smooth.
- Reset everything a client remembers when a new game starts, and test three matches in a row in two browsers.
- A deterministic game can show how a level is done, and the best player's run (`references/watching-runs.md`).
- Sounds that come often are short, dry and dark, never bells. Let the owner pick from samples before going live (`references/game-sounds.md`).
- Own names, art, levels and sounds. A famous game is only the bar for how good it should feel.

## Leaderboards

- **Not every game needs a board.** Two dozen boards in one row are unreadable; keep the ones for games people compare themselves in. The game itself stays. Drop its rank button and its server answer too, not only the entry in the list.
- Pick the game from a grouped list beside the table on a desktop (board games, casino, skill) and from tiles above it on a phone, never from one long scrolling row. Subcategories (worlds) are numbers below the title.
- One page for all boards: rated games by Elo, chip games by winnings, solo games by best run, each with its own sensible number. Say in one line what counts.
- Solo results are claims from the client. Check them on the server: a token at the start, a lowest believable time, never more time than has passed. Write only when the result is better.
- **An empty board after weeks is a finding.** Ask the database how many people have an entry. One board only took a whole world run without a break, so it had none, although people played the game every day. Count the smallest thing people do anyway (one level).
- An empty board invites ("The first result takes place 1"), and an error must not look like an empty board.
- Everything another player's browser sends (names, snapshots, inputs) is untrusted in the room too: cap sizes, counts and number ranges before it is stored or passed on. One oversized snapshot can freeze everyone else.

## Solo games in the lobby

- Solo games open in a lobby window (an iframe of the game page with `?embed=1`). Old standalone URLs must not stay reachable as full pages: a top-level visit (`window.top === window` or no embed flag) does `location.replace('/?play=<id>')`. A server redirect can't tell the iframe from a top-level visit. Add canonical to the lobby, `noindex`, and drop them from the sitemap.
- Typing games need a phone path: a visually hidden focusable input that opens the soft keyboard on tap, read through `input`/`beforeinput` (Android sends keyCode 229), with the current text kept above the keyboard via `visualViewport`.

- Progress kept only in the browser is lost with the browser. Fine for a quick puzzle; a game with 76 levels needs it on the account: one JSON document per account and game, written a few seconds after a change. Every write names the revision it started from; if another device was faster the page merges both (of everything the better one) and writes again. Nobody has to choose, nothing is lost.
- Guests without mail or password get into their account on a new device with a recovery code: made on request, shown once, stored as an HMAC, a new one replaces the old.
- A puzzle that is left halfway is still there after a reload or a look at the lobby.
- Count solo games too, or nobody knows which ones are played.

## Retiring a game

- Remove it everywhere in one change: lobby list, scripts, CSS, art, help, daily tasks, awards, sitemap, credits, engine registry, engine files and tests. Keep old rows in the database; stats pages skip unknown games. Old deep links and room codes fail gracefully. Counts on the landing page come from the real list.

## Checking games

- Play every game in a browser at 1400x900 and 390x844: open, start against bots, play moves, use every button (look, sound, hints, chat, resign, rematch, back), finish, leave. Party games without bots: at least the waiting screen and a private table.
- Watch for page errors, console errors, failed requests, layout that jumps on hover (a hint line that changed between one and two lines moved the whole roulette table), sheets under other panels (z-index), Escape not closing chat on phones, chip rows overflowing on phones.
- Chat starts closed in games; players open it themselves.
- Also play the second match, the rematch and a match with two real browsers. The worst bugs of one release showed only there.
- Changed levels: reset times and records of those levels only, keep what was collected, and look first whether the board holds any entries that would be lost.
- The first thing after opening a game is part of it: the loading picture belongs in the middle of the stage, and numbers that arrive later (chips) get a neutral placeholder, never a wrong value.

## Files

| File | Use |
| --- | --- |
| `references/action-games.md` | Fun, difficulty, level design and proofs, bosses, smoothness, replays, online for two, speedruns, art, phone |
| `references/puzzle-levels.md` | Annoying or hard, levers and boxes, a free way back, proving that a puzzle can't be skipped, jokes |
| `references/watching-runs.md` | "Show the solution" and watching the run of place 1: recordings, checks, controls, the way back |
| `references/game-sounds.md` | Choosing sounds by what they are, samples for the owner, what can be measured |
| `scripts/sound-check.py` | Length, brightness and loudness of sound files or sprite clips |
| `scripts/frame-audit.mjs` | Frame rate, gaps, script time and costliest functions while keys are pressed; worst case without a graphics card |
