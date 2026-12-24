# The record: what the series remembers

Every episode brings its own part, `record`. The viewer does not see it. The next episode is written by it, a voice is found
for everybody who speaks by it, and code finds in it what does not fit together.

```
{
  "people": [
    { "name": "Marta", "who": "the lighthouse keeper, the hero's aunt", "sex": "f", "age": "old", "temper": ["stern", "warm"], "speaks": "in short pieces, never ends a sentence" }
  ],
  "things": [ { "name": "the lamp key", "with": "Marta" } ],
  "happened": [
    { "at": "03", "who": "Marta", "gives": "the lamp key", "to": "hero" },
    { "at": "05", "who": "hero", "learns": "the light was never broken" },
    { "at": "06", "who": "hero", "tells": "f1", "to": "Marta" },
    { "at": "07", "count": "night", "is": 2, "only": "up" }
  ]
}
```

- `hero` is the one who tells the story, or the viewer when it is told to them. The hero needs no card. In a tale and in a nature
  film the storyteller is not in the story: there everybody has a name.
- `people`: whoever speaks, and others the story will need. Only those who are new, or of whom something new is known. `name` is as
  the lines say it, and it and `who` are in the language of the episode; everything else in the record is in English. `sex` is `m`
  or `f`, for an animal or a machine the one it sounds like. `age` is `child`, `young`, `grown` or `old`. `temper` is one to three of
  calm, warm, merry, lively, brisk, sly, stern, gruff, cold, proud, timid, sad, dreamy.
- `things`: only new ones, only those the story turns on. `with` is the one who has it, or where it lies.
- `happened`: up to eight short facts, in order, `at` is the line. Somebody (`who`) `takes`, `gives` (`to`), `uses`, `loses` or `breaks` a
  thing; `goes` to a place; `learns` a fact; `tells` it (`to`); `leaves` the story for good (`true`) or `returns` to it. A fact the
  record has already is named by its number there. A `count` is a number the story keeps: what it `is` now, and `only` `up` or `down`
  if it never goes the other way.
- Whoever and whatever is in the record already keeps the name it has there.
- What happens on the way that is wound back did not happen: it is not written down.

What code sends back:

- somebody speaks and has no card, or a line stands wholly in quotes and nobody is named as its `speaker`;
- somebody uses or gives a thing that another one has, that is lost or broken. First it is taken, given or found;
- somebody tells what they do not know;
- somebody who left for good speaks or acts;
- a count goes the way it never goes.
