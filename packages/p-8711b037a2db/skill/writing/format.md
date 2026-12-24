# What you answer with

One JSON object and nothing around it. What people read or hear is in the language of the episode. Names of scenes, spots,
states, sounds and moods are exactly as listed.

```
{
  "title": "the title of the series",
  "name": "the title of this episode, one to four words: a thing or a person out of it, nothing that gives away the turn",
  "logline": "one sentence: what this episode is about, without giving away the turn",
  "series": { "title": "…", "world": ["Law: …", "Runs out: …", "The main thing: …", "The second voice: …", "- The secret: …", "- The end of the season: …"] },
  "lines": [
    { "id": "01", "text": "what the subtitles show", "speak": "how it is read, only if it differs", "speaker": "who says it, only if it is not the narrator" }
  ],
  "radio": ["ids of lines heard over a radio or a phone"],
  "deep": ["ids of lines said in a threatening voice"],
  "large": [ { "id": "02", "words": ["never", "open"] } ],
  "hud": ["NIGHT 1/7", "02:14"],
  "music": "a mood", "bed": ["a bed"], "fork": "light",
  "shots": [
    { "at": "01", "set": "house/stairs", "spot": "all", "state": { "bulb": 1 } },
    { "at": "01", "word": "neighbour", "set": "house/stairs", "spot": "fixer", "s": [1.6, 1.9] }
  ],
  "events": [
    { "at": "03", "word": "door", "change": { "ajar": 1 }, "over": 0.8, "sfx": "creak" }
  ],
  "texts": { "house/stairs": { "note": "what is written on the note" } },
  "choice": {
    "q": "Open it?",
    "a": { "title": "Open", "price": "what it costs", "set": "house/stairs", "spot": "door", "state": { "ajar": 1 } },
    "b": { "title": "Leave", "price": "what it costs", "set": "house/stairs", "spot": "steps" }
  },
  "branches": { "wrong": "a", "wrongLines": ["02", "05"], "rightLines": ["07", "10"] },
  "worldAdd": ["what became known in this episode, what is left, which way was right"],
  "record": { "people": [], "things": [], "happened": [] },
  "cast": { "narrator": "id of a voice", "second": "id of a voice", "characters": { "Name": "id of a voice" } }
}
```

- `series` only with the first episode of a series; `branches` and `worldAdd` only with later ones; `record` with every episode, it
  is described below; `cast` only when a list of voices is given, and in it only those the person asked for.
- `speaker` is the name of the one whose words a line holds, as in the record. They read only what stands in quotes, the rest of
  the line is the narrator's. A line wholly in quotes always has a `speaker`: `"narrator"` if the narrator reads it from a paper.
- `at` is the id of a line, `word` a word of that line, as it is written there: the shot or the event comes on that word. Without
  `word` it comes with the line.
- A shot: `set` is a scene, `spot` a place in it to look at. `s` is how close the camera is, from and to, 1 is the whole scene;
  leave it out and the spot's own is taken. `state` sets states at the cut, at once.
- An event: `change` changes states of the scene that is on, over `over` seconds; `sfx` is an effect, `volume` 0–1; `hud` puts
  new words into the corner; `fx` is one of `shake`, `flash`, `end`, `rewind`.
- `end` puts the word THE END on black after its line, `rewind` winds the picture back before its line. Their sounds and the
  pause between them come by themselves, so do the sounds at the cards.
- `large` are words of a line said large and in colour: one or two in an episode, where it turns.
- `texts` are the words inside a scene, for scenes that have them.
- `fork` is `dark` for a story that threatens, `light` for any other.
- The mark “YOUR CHOICE” is drawn by the player: neither draw nor mention it.
