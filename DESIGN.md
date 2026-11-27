# Koi Catch — Design Doc (v0.1 draft)

*Working title. Alternatives: "Pond Run", "Net Worth", "Koi Boy".*

## Concept
A guy at the bottom of the screen collects koi for his backyard pond with a handheld fishing net. Koi fall from the top, and he slides left and right to catch them. Mixed in are beer cans and random junk he has to dodge. Every so often, a troublemaker shows up at the top and starts throwing junk on purpose. Catching junk plays one of your custom sound clips.

## Platform & Tech (same as Hallway Jump)
- Mobile web, playable from a URL, hosted on Vercel
- Global high score with 3-letter initials
- Art: **realistic photo cutouts** of real people (net guy and dropper), with backgrounds removed and saved as transparent PNG/WebP at ~300–500px tall
  - 3–5 poses per person instead of animation (Net Guy: ready / lean left / lean right / happy catch / hit; Dropper: peek / throw / laugh)
  - Code adds bounce, wobble, and squash for life
  - Consider real koi photos + a real backyard/pond background so the style stays consistent
  - Get everyone's OK before their photo goes live
- **Orientation: portrait** (default). Falling-object games use the tall screen better. *Open question.*

## Controls
- **Drag anywhere** on the screen to slide the net guy left and right (he follows your finger's X position)
- No buttons needed
- Optional later: a quick tap that does a "net swoop" for a slightly wider catch zone, with a cooldown

## Characters
| Role | Notes |
|---|---|
| Net Guy (player) | Real person, cartoonified. Holds the net out in front. Only the net catches things. Junk that hits the net counts as caught junk |
| The Dropper | Real person, cartoonified. Pops up at the top occasionally and tosses junk. Could be one person or a rotating cast |

## Good Items — Koi
Each breed has its own look and point value. Rarer breeds fall less often and are worth more.

| Breed | Look | Rarity | Points |
|---|---|---|---|
| Kohaku | White with red patches | Common | 10 |
| Sanke | White with red + small black spots | Common | 10 |
| Showa | Black with red and white | Uncommon | 20 |
| Chagoi | Bronze / brown, friendly and chunky | Uncommon | 20 |
| Asagi | Blue-gray scales, red-orange belly | Uncommon | 25 |
| Ogon | Solid metallic gold | Rare | 40 |
| Butterfly Koi | Long flowing fins | Rare | 40 |
| Tancho | White with a single red circle on its head | Very rare | 75 |

Ideas:
- **Pond tracker:** caught koi show up swimming in a little pond in the corner of the screen
- **Collection screen:** shows which breeds you've caught at least once, with locked silhouettes for the ones you haven't
- **Flop physics:** koi wiggle and drift a bit as they fall, so they're harder to read than junk

## Bad Items — Junk
| Item | Behavior |
|---|---|
| Beer can (several generic cartoon varieties) | Falls straight and fast |
| Crushed can | Falls fast and slightly erratic |
| Tallboy | Bigger hitbox |
| Old boot | Slow, big |
| TV remote | Spins as it falls |
| Flip-flop | Floaty, drifts side to side |
| Tire | Bounces once when it hits the ground |
| *(more random stuff — your choice)* | |

Note: if the game is public, use made-up can designs rather than real beer logos.

## The Dropper Event
- Every ~20–30 seconds (more often as the game goes on), the Dropper appears at the top
- **Telegraph:** a short warning first (they peek in, or a "!" appears) so it feels fair
- They throw a burst of 3–6 junk items, aimed roughly at where the player is
- Koi keep falling during the burst, so there's a risk/reward tension
- Optional: a voice clip from the Dropper when they show up

## Sound
- **Catching junk:** plays one of your custom clips. Pick at random from a pool, or give each junk type its own clip
- Catching koi: a satisfying splash or "plip"
- Rare koi catch: something bigger, like a little fanfare
- Dropper appears: a warning sting or voice clip
- Note: mobile browsers only allow sound after the first tap, so the "Tap to Start" screen unlocks audio

## Rules & Scoring (defaults, open for tweaking)
- **Lives:** 3 strikes. Catching junk = 1 strike
- **Missed koi:** no strike, but it breaks your streak (koi lands with a sad flop)
- **Streak bonus:** consecutive koi catches build a multiplier (x2 at 5, x3 at 10, etc.), reset by a missed koi or caught junk
- **Difficulty ramp:** fall speed, spawn rate, and Dropper frequency all go up over time
- **Game over:** at 3 strikes. Show score, koi caught by breed, and the high-score check

## High Score
- Same as Hallway Jump: global high score, 3-letter initials, and a "new record" alert shown only to the player who beat it

## Open Questions
1. Portrait or landscape?
2. Missed koi: no penalty (current default), or should missing a rare one cost something?
3. Who's the Net Guy, and who's the Dropper? One Dropper or a rotating cast?
4. One sound clip per junk type, or a random pool?
5. Selectable net guys like the 4 jumpers, or just one?
6. Any power-ups? Ideas: bigger net for 10 seconds, slow-mo, a "magnet" that pulls koi in

## Build Order (suggested)
1. Net guy moves with drag; koi fall and get caught; score counter
2. Junk falls; strikes and game over
3. Dropper event
4. Sound clips
5. Art swap to cartoonified photos
6. High score + deploy

## Build Status
- **v0.1 (playable):** drag controls, 8 koi breeds with rarity, 7 junk types with behaviors, Dropper event with warning, 3 strikes, streak multiplier, pond tracker, collection screen, difficulty ramp, local best score. Placeholder art auto-swaps when image files exist. See ASSETS.md.
- **Next:** hook up the global high score + initials from Hallway Jump, add real photos and sound clips, deploy.

## v0.2 changes
- Dropper stays at the fence the whole game and throws **all** junk (koi still fall from the sky). She wanders along the fence; regular throws land all over, frenzy throws are aimed at him.
- Frenzy every ~15–28s: she ducks with a flashing "!", fires a 3–6 can burst, then screams with both hands up (replaces the laugh).
- Game over: short pause on the final hit, then two videos play back to back (`videos/pour.mp4`, then `videos/sad.mp4`), then the score/collection screen. Tap skips a clip.

## v0.3 changes
- Realistic art: photo background (`images/background.jpg`), 8 koi sprites, 7 junk sprites.
- Junk lineup: can, crushed can, tallboy, robot model kit, TV remote, game controller, luxury watch (boot/flip-flop/tire removed).
- Fence line moved to y=132 and ground line to y=722 to match the background. Koi drawn a bit bigger.
- Note: robot/controller/watch are real brands — swap for generic versions before going public.

## v0.4 changes
- Game over plays ONE video: `videos/victory.mp4` (puppies) if you beat your best score and scored 500+ (`victoryMinScore` in config), otherwise `videos/fail.mp4` (beer pour + his reaction).
- Videos compressed to 720x1280 for fast loading on phones (~2–2.5 MB each).

## v0.5 changes
- New victory video (compressed to ~1.7 MB).
- Junk lineup is now 8 items: can, crushed can, pint of beer, beer bottle, robot model kit, hammer, old TV, luxury watch (tallboy/remote/controller removed). Hammer falls fast and spins; TV is big, slow and drifts.

## v0.6 changes
- Victory video also ALWAYS plays for any score of 1000+ (`alwaysVictoryScore`), even if it isn't a new best.

## v0.7 changes
- Dropper voice lines: Kehsaki / Stupid / Yah / You know why rotate in order on every throw (`sounds/throw_*.mp3`). She won't talk over herself unless `throwOverlap: true`.
- Net guy says "Oosh" (`sounds/hit_oosh.mp3`) whenever junk hits the net.
- Clips trimmed of leading silence and volume-matched.
