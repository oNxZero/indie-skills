# Game sounds by someone who can't hear them

An agent can measure a sound but not hear it. In one platformer the coin sound was wrong three times: first almost pure noise, then a tuned glockenspiel ladder (clean in every measurement, hard on the ears), then a softer thumb piano that still sounded like jingle bells. What was missing each time was not quality but the question what the sound should be.

## Choose what it is first

- **Sounds that come many times a minute are short, dry and dark.** Under about 60 ms, most energy below 1.5 kHz, no ringing tail, no reverb. Coins, steps and clicks belong here.
- **No bells, chimes or little tunes for pickups.** Music theory (pentatonic ladder, exact tuning) doesn't save a bell that rings forty times a level.
- Take the sound from the thing: tea gurgles, a key turns in a lock, a lamp is a switch and a flame, falling out is wood tumbling down steps. Each pickup is then told apart by material, not by melody.
- Rare moments (a level won, a record) may ring and be longer.
- In a row: raise the pitch a hair per step (about a third of a semitone, ten steps at most) and lower the volume a little. Two alternating takes keep it from sounding like a machine gun.

## Let the owner choose by ear

- **Send two or three short files before anything goes live**, each clearly different in material (pop, wood, chip), each with a run of 14 coins at game speed and then the other pickups. A single coin says nothing about the fortieth.
- Build a default so work goes on, name the variants in one or two words, and ship the chosen one.
- When a sound is rejected twice, leave the whole idea (bells). Turning it down or tuning it lower gets the same answer again.

## Measure what can be measured

`scripts/sound-check.py` prints for every file or sprite clip: length, middle of the energy, share above 1.5 and 3 kHz, loudness of the first tenth of a second.

| Coin | Middle | Above 1.5 kHz | Owner |
| --- | --- | --- | --- |
| glockenspiel | 1,800 to 2,500 Hz | 27 to 81 % | rejected: hard on the ears |
| thumb piano, an octave lower | 410 to 1,050 Hz | about 1 % | rejected: still bells |
| pop with a chip knock under it | about 600 Hz | about 0 % | chosen |

Low numbers are needed but not enough: the second row measured fine.

- Bring all effects of one game to about the same loudness (within 4 dB), the frequent ones 2 to 4 dB below the rest. Measure through the game's own sound engine, not the raw file: filters, reverb and limiter change it.
- Cut from recordings with a clear licence (CC0), check it on the page of each file, and keep the list next to the sounds. A build script turns sources into one sprite, so a change is one command.
- Then check in the real game that the new file is loaded and asked for: count the calls while a recorded run plays.
