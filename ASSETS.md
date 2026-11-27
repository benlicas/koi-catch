# Koi Catch — Asset Guide

Drop files into `images/` and `sounds/` using the exact names below. Anything missing
falls back to a placeholder, so you can add them one at a time and refresh.

## General rules for every character image
- **Separate image per pose**, not one sprite sheet. AI generators are bad at evenly spaced grids, and separate files are easier to swap.
- **Transparent background (PNG)**. If your generator can't do transparency, use a plain solid white or green background and remove it after (remove.bg, Photoshop, or iPhone "lift subject").
- **Same canvas size, same framing, same person, same outfit, same lighting** for every pose of a character. Generate the first pose, then use it as the reference image for the rest ("same person, same clothes, same lighting, same camera distance").
- Final size: resize to the sizes below and save as PNG (or WebP renamed to .png is not OK — keep it real PNG).

---

## Net Guy — 5 images, 600 × 900 px (2:3 portrait)
Framing: **full body, head to toe, facing the camera, centered, feet touching the bottom edge.**
He holds a long-handled fishing net **raised above his head**, hoop horizontal-ish with the **opening facing up**, like he's about to catch something falling from the sky.

The game's catch zone is the **top ~18% of the image, middle ~70% wide**, so the hoop should sit there.
(If it ends up somewhere else, adjust `netGuy.netBox` in `config.js`.)

| File | Pose |
|---|---|
| `netguy_ready.png` | Standing ready, net up, focused/eager look |
| `netguy_lean_left.png` | Leaning/stepping to his left (screen left), net still up |
| `netguy_lean_right.png` | Leaning/stepping to screen right, net still up |
| `netguy_catch.png` | Big happy grin, celebrating, net still up |
| `netguy_hit.png` | Wincing, eyes squeezed shut, like a beer can just bonked him |

**Prompt template:**
> Photorealistic full-body photo of [the person in the reference photo], standing and facing the camera, holding a long-handled fishing net raised above his head with the net opening facing upward. [POSE]. Entire body visible from head to feet, centered, feet at the bottom edge of the frame. Plain transparent background, even soft lighting, vertical 2:3 image, 600x900.

Only `netguy_ready.png` is required. Lean poses fall back to tilting the ready pose; hit falls back to a red flash.

---

## Dropper — 3 images, 520 × 680 px (portrait)
Framing: **waist up**, leaning forward slightly **as if looking down over a backyard fence**, centered, facing the camera. The bottom of the image gets hidden behind the fence in-game, so the head and arms matter most and the top half of the image is what shows.

| File | Pose |
|---|---|
| `dropper_peek.png` | Sneaky grin, peeking, hands low |
| `dropper_throw.png` | One arm cocked back mid-throw, holding a beer can |
| `dropper_laugh.png` | Laughing hard, head tilted back |

**Prompt template:**
> Photorealistic waist-up photo of [the person in the reference photo], leaning forward slightly as if looking down over a fence, facing the camera, centered. [POSE]. Plain transparent background, even soft lighting, vertical image, 520x680.

Only `dropper_peek.png` is required; the others fall back to it.

---

## Optional images
- **Koi** — `koi_kohaku.png`, `koi_sanke.png`, `koi_showa.png`, `koi_chagoi.png`, `koi_asagi.png`, `koi_ogon.png`, `koi_butterfly.png`, `koi_tancho.png`
  Top-down view, **horizontal, head facing RIGHT**, transparent, ~400 × 220 px.
- **Junk** — `junk_can.png`, `junk_crushed.png`, `junk_tallboy.png`, `junk_boot.png`, `junk_remote.png`, `junk_flipflop.png`, `junk_tire.png`
  Upright, transparent, roughly the shape of the placeholder (cans tall and narrow, tire round). ~200 px on the long side. Use made-up can designs if the game is public.
- **Background** — `background.png`, 450 × 800 (or 900 × 1600). Sky at top, a fence band around y=150–176, grass from y=730 down.

---

## Sounds (`sounds/`)
mp3 or m4a. Keep clips short (under ~2 seconds).
| File | When |
|---|---|
| `junk1.mp3`, `junk2.mp3`, `junk3.mp3` … | **Your clips.** One plays at random when junk hits the net. Add or remove names in `CONFIG.sounds.junk`. |
| `splash.mp3` | Koi caught (optional) |
| `rare.mp3` | Rare koi caught (optional) |
| `dropper.mp3` | Dropper appears (optional — a voice clip is great here) |
| `gameover.mp3` | Game over (optional) |

Note: sounds load via fetch, so they won't play if you open `index.html` straight from disk. Test with a local server (`npx serve .`) or on Vercel. Images work either way.

---

## Game-over videos (`videos/`)
| File | What |
|---|---|
| `pour.mp4` | Her pouring beer into the pond (plays first) |
| `sad.mp4` | Him screaming sadly about it (plays second) |

- **mp4 (H.264 video + AAC audio)** plays on every phone. iPhone .mov files: convert/export as mp4.
- **Portrait (9:16)** fills the phone screen; landscape clips get black bars.
- Keep them short and small: **under ~10 seconds and ~5 MB each** so they load fast on cell data.
- Tap skips the current clip. If a file is missing, the game skips straight to the game-over screen.
- The Dropper's 3rd pose is now `images/dropper_scream.png` (replaces the laugh).
