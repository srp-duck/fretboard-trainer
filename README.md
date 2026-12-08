# Fretboard Trainer

A customizable guitar fretboard practice app. It starts with note recognition; scales and intervals come later.

## Practice modes

- **Name the note**: a position lights up and you name it (buttons or keys `A`–`G`, `Shift` for sharps).
- **Find on string**: you are given a note and a string, and you click where it is.
- **Find all**: click every place the note appears in your fret range.

## Customize

- Tuning presets (standard, drop D, DADGAD, open G, 7-string, bass, ukulele) or any custom tuning, with any number of strings
- Fret range and number of frets shown
- Which strings are quizzed
- Note pool: naturals, all 12, or a hand-picked set
- Sharps, flats, or both
- Left-handed, low string on top, fret numbers, inlays
- Sound, auto-advance delay, time limit
- Adaptive mode drills your weak and slow spots more often
- Accuracy heatmap per position (saved in your browser, per tuning)

## Develop

```sh
npm install
npm run dev
```

Pushing to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`.
In the repo settings, set **Pages → Source** to **GitHub Actions** if it isn't already.
