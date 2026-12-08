# Fretboard Trainer

Learn the notes on a 6-string guitar in standard tuning. Live at https://srp-duck.github.io/fretboard-trainer/

## Modes

**Select note** (you're given a note, you tap where it is)
- *per string*: find the note on one highlighted string
- *per fret*: find the note in one highlighted fret
- *complete board*: find every place the note appears

**Identify note** (you're shown a position, you name the note)
- *single note*: one `?` on the board, answer with the note buttons
- *per fret*: a whole fret is highlighted; tap each `?` to open the note picker

Wrong answers turn red and count as false; correct ones turn green. **Next** unlocks once the question is solved.

## Settings

- **Answer with** (per quiz): tap the fretboard, or use buttons. Select note uses string and fret buttons; Identify note uses note buttons, and per fret it goes through the strings one by one.
- **Notes**: which notes can come up
- **Frets**: the fret range to practise
- **Accidentals**: spell black-key notes as flats or sharps (turn them on in Notes)

Settings are remembered in your browser. Works on phones: the fretboard scrolls sideways and jumps to the fret in question.

## Develop

```sh
npm install
npm run dev
```

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`.
