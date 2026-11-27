# Koi Catch

A portrait phone game: drag the net to catch falling koi for the pond while the neighbor throws beer cans (and worse) over the fence. 3 strikes and you're out.

Plain HTML5 canvas + JavaScript. **No dependencies, no build step.**

## Run it locally

Double-click **`start.bat`**, or in a terminal:

```
cd D:\Projects\koi-catch\koi-catch
py serve.py
```

It opens http://localhost:8000 and prints a **Phone** address to use on the same Wi-Fi.

## Deploy to Vercel

1. Push this folder to a GitHub repo.
2. In Vercel: **Add New → Project**, import the repo.
3. Framework preset: **Other**. Leave the build command empty and the output directory as the repo root.
4. Deploy.

## Where things are

| File | What it does |
|---|---|
| `config.js` | **All tunable numbers**: sizes, fence/ground lines, difficulty ramp, koi breeds + points, junk items, sounds, video thresholds |
| `game.js` | Everything else: input, spawning, the Dropper, catching, scoring, drawing, game-over videos |
| `images/` | Net guy (5 poses), Dropper (peek/throw/scream), 8 koi, 8 junk items, background |
| `videos/` | `fail.mp4` (normal game over), `victory.mp4` (new best 500+, or any 1000+) |
| `sounds/` | Drop clips here and list them in `config.js` → `sounds` |
| `ASSETS.md` | File names, sizes and prompts for every image/sound/video |
| `DESIGN.md` | Design doc + change log |

## Next steps

- **Global high score** with initials (same plan as Hallway Jump: Vercel API route + KV/Upstash).
- **Sound clips:** Oma1, Oma2, Lex_screaming, Texoma_Dr are converted to mp3 and waiting for their spots.
