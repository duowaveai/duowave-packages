# «Эй ДиВи» / “Hey Deevi”

The word that calls the home. A small program listens to the microphone on the device itself and, on the word, wakes the
home through the hub: the bus letter `system/activator` → `wake`, with the sound around the word, so that «Эй ДиВи,
который час» goes in one breath. Where the microphone's sound is, it learns by the letter `system/mic` → `open`, which the
person allows once.

- `bin/` holds the program for each system, written in Go. Its source is not open; the open works inside are in `NOTICE`.
- `words/divi.bin` is the trained model of the word, 0.48 MB, one for «Эй ДиВи» and “Hey Deevi”.
- `characterWords: true`: while a character with a word of its own answers, the program hears that word instead. It asks
  which one at its start (`system/activator` → `words`), and the model comes from the character's package.
- The function `clips` gives the time and the certainty of each hit (the last 500). The sound of the last 20 is kept in
  RAM only, and only after `{ "keep": true }`.

What the model was checked on, all of it unseen in training: Russian voices 134 of 138, English voices 127 of 140, false
hits 6 in 7.3 hours of speech, meetings, rooms and noise. Other languages were not measured.

The training data is free: see `NOTICE`.
