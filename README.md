# Fretboard Trainer

Learn the notes on a 6-string guitar in standard tuning. Live at https://srp-duck.github.io/fretboard-trainer/

## Modes

**Free practise**: tap any fret on any string to see its note (tap again to hide it).

**Select note** (you're given a note, you tap where it is)
- *per string*: find the note on one highlighted string
- *per fret*: find the note in one highlighted fret
- *complete board*: find every place the note appears

**Identify note** (you're shown a position, you name the note)
- *single note*: one `?` on the board, answer with the note buttons
- *per fret*: a whole fret is highlighted; tap each `?` to open the note picker

**Music theory**
- *scales*: "Which notes are in the G major scale?" Tap the notes of the scale in order, starting from the root. A scale note tapped too early flashes red (counts as false) and can be tapped again later. Wrong notes turn red and count as false, right ones turn green. Once all seven are found the scale is shown in order. Scales are spelled so each letter appears once (G major has F♯, not G♭; F♯ major has E♯). Settings: which scale types (major, minor, lydian) and which root notes (default C D E F G A B). The note chips are shuffled for each question, with notes on the same letter kept side by side (D♭ D, F F♯).
- *chords*: "Build the D major 7th chord". Same idea for major, major 7th, sus2 and sus4 chords, spelled from the major scale on the root (Dmaj7 = D F♯ A C♯). **Show hint** explains which scale degrees and intervals the chord uses. Settings: chord types and root notes.

**Ear training**
- *intervals*: two notes are played with a plucked-guitar sound and you name the interval (m2 up to the octave). Press ▶ (or <kbd>Space</kbd> / <kbd>R</kbd>) to hear it again, <kbd>Enter</kbd> for the next one. Once answered, tap any interval to hear it from the same note and compare. Settings: which intervals, direction (ascending, descending, harmonic: any mix), note range (E2–E5), speed between the notes, and auto-play of each new question.

**Rhythm**
- *strumming patterns* (Strumming pattern practise): set the tempo (BPM) and press **Start** (or <kbd>Space</kbd>). After a count-in, a random one-bar strumming pattern in 4/4 is shown (↓ down, ↑ up, empty = miss the strings) and a marker follows the metronome across it. The next pattern, also random, is already shown below. <kbd>+</kbd> / <kbd>−</kbd> change the tempo while playing. Settings: 8th or 16th-note grid, how many strums (few, medium, many), beat 1 always down or random, bars per pattern (1, 2, 4), count-in (none, 1 or 2 bars), metronome click on or off.

Wrong answers turn red and count as false; correct ones turn green. **Next** unlocks once the question is solved; **Skip** moves on to a new question without answering (hidden during a game).

## Game

On every quiz page the 🎮 button (next to ⚙) starts a 50-note game. A note counts as right if you get it on the first try. Results (date, quiz, right, wrong, time) are saved in your browser and listed under *Past games*.

In *Identify single note* each game note has a 5-second limit, shown as a red ring around the **?**. No answer in time counts as wrong.

## Settings

- **Answer with** (per quiz): *Fretboard*, or *Dropdowns*, which hides the board and lists each note to place with a string and a fret dropdown. A row is checked as soon as both are chosen.
- **Notes**: which notes can come up
- **Strings**: which strings to practise (applies to every quiz and the game)
- **Frets**: the fret range to practise
- **Accidentals**: spell black-key notes as flats or sharps (turn them on in Notes)

Settings are remembered in your browser. Works on phones: the fretboard scrolls sideways and jumps to the fret in question.

## Install as an app

It's a PWA and works offline once opened.

- **iPad / iPhone:** open the site in Safari (or Chrome), tap Share, then *Add to Home Screen*.
- **Android / desktop Chrome or Edge:** use *Install app* in the browser menu or the install icon in the address bar.

## Develop

```sh
npm install
npm run dev
```

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`.
