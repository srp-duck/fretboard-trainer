# Fretboard Trainer

A guitar fretboard practice app, starting with a basic note trainer for a 6-string guitar in standard tuning.
Scales, intervals and more options will come later.

A position lights up on the fretboard and you name the note. You can limit the fret range (0–5, 0–7, 0–12) and include sharps.

## Develop

```sh
npm install
npm run dev
```

Pushing to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`
(repo **Settings → Pages → Source** must be set to **GitHub Actions**).
