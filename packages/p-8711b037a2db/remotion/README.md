# The picture of the Feed

Vertical episodes (1080×1920, 30 frames a second) are drawn by code with Remotion. This folder is everything the engine
bundles and draws: looks, scenes, the episode made of data, the copy to send. Drawing needs no network: fonts are in
`../assets/fonts/`, the sounds and the music are made by the engine right before the drawing.

```
root.tsx       makeRoot(episodes made by code): every composition
lib/           kit (subtitles, sound, camera, film), stage (Shot, Card), timeline, episode, say, fonts
looks/         the looks: index.ts (LOOKS: paints, the frame of an episode), one file each with its sample scene
scenes/        scenes made of data: SceneView draws them, paint.ts says how a look paints, Scene is for your code
sets/          scenes made of code: storozh/ (glass), kompas/ (riso), look/ (the sample of each look)
data/          an episode made of data: types.ts (the format), times.ts (when), DataEpisode.tsx
share/         the copy to send, the mark, the plaque, the outro, the card
examples/      episodes made by code, to learn from
dev/           looking at scenes and stories while making them
```

## An episode made by code

`episodes/<id>/code/Episode.tsx` (and files of your own beside it) exports `meta` and `Episode`:

```tsx
import { Film, Music, Sfx, Subtitles, Voice, fonts, ramp, shake, useTime, Circled } from '@feed/lib/kit';
import type { EpisodeMeta, EpisodeProps } from '@feed/lib/episode';
import { cues } from '@feed/lib/timeline';
import { Card, Shot } from '@feed/lib/stage';
import { LOOKS } from '@feed/looks';
import { Scene } from '@feed/scenes';                       // scenes made of data, in any look
import { GlassRoom, DoorRoom } from '@feed/sets/storozh';   // scenes made of code: worlds as components
import { SetView } from '@feed/sets';                       // or any of them by its id

export const meta: EpisodeMeta = { id: 'lamp-02', lang: 'en', pacing: { defaultPre: 0.3, pre: {}, endHold: 3.6 }, choiceLine: '09' };
export const Episode: React.FC<EpisodeProps> = ({ tl, draft }) => { … };
```

- `useTime()` is the second of the episode. When things happen comes from the lines: `const c = cues(tl)`, then `c.s('03')`
  and `c.e('03')` are the start and the end of a line, `c.find('03', /^door/)?.start` a word of it.
- `ramp(t, a, b)` goes from 0 to 1 between two moments, `shake(t, [moments])` gives `{ x, y }`.
- `<Scene id="house/stairs" look="ink" t={t} spot="door" s={1.6} state={{ ajar: 1 }} />` is a scene made of data: its spots,
  states and texts are in the list of scenes. `fx`, `fy`, `s`, `cy` move the camera instead of a spot, `close` is the
  closest it comes, `texts` the words inside.
- `<Shot fx={540} fy={900} s={1.4}>…</Shot>` puts a point of a world into the middle of the frame, for a world of your own or
  one from `sets/`. A world is 1080×1920; `s` is never below 1.
- `<Voice tl={tl} />`, `<Subtitles tl={tl} hideFrom={cards} look={LOOKS.ink.sub} />`, `<Film grain={0.03} />`.
- `<Sfx at={c.s('04')} src={`${meta.id}/sfx/creak.wav`} volume={0.6} />`; a bed is the same with `loop` and `duck={speech}`.
  `<Music src={`${meta.id}/sfx/music.wav`} speech={speech} lift={cards} />` is there when `episode.json` has `"music": "<mood>"`.
- `<Card top={250} color={…} item={{ n: '①', title, price }} show={…}>picture</Card>` is a card of the fork, the second one at
  `top={880}`. `meta.choiceLine` is the line the cards come with: 0.1 s before it.
- After the first episode both ways are shown: `meta.branches = { wrong: 'a', wrongLines: ['02', '05'], rightLines: ['07', '10'] }`.
- Fonts are only `fonts.display`, `ui`, `hand`, `pixel`, `serif`, `mono`. Chance is only `rng(seed)` from `@feed/scenes/lines.mjs`, time only
  `t`: every frame is drawn by itself, in any order.
- Keep what matters between 240 and 1420 from the top and left of 930: the buttons of the player are on the right.

The files of an episode: `voice.<language>.json` is `{ lang, lines: [{ id, text, speak?, speaker?, role? }] }`. `speaker` is the
name of the one who says what stands in quotes, as the record of the series knows them: the engine finds a voice for them. A line
with a `role` has its subtitle in the accent colour, `radio` and `phone` have a hiss under it. `audio/` and `sfx/` are made by the engine.

## An episode made of data

The format with all its words is `data/types.ts`, what the model is told is `../skill/writing/format.md`. Shots stand on lines
and words: a cut is 0.15 s before a line and 0.1 s before a word. A state changes smoothly over `over` seconds. `end` puts THE END
on black after its line, `rewind` winds back before its line. The mark “YOUR CHOICE” is the player's, no picture draws it.
The episode carries its scenes whole (`scenes`): an update of the skill never changes one already made.

## Compositions

| Composition | inputProps | What |
|---|---|---|
| `data` | `{ episode }` | an episode made of data, as long as its voice; without a voice a silent draft |
| `<meta.id>` | none | an episode made by code |
| `look-<look>` | none | the look's own scene, 6 s, without words; a second of `look-papercut` tells whether the graphics card draws faster (`engine/drawer.mjs`) |
| `set` | `{ id, state?, spot?, fx?, fy?, s?, t? }`, or `scene` and `look` instead of `id` | one scene |
| `share` | `{ src, duration, choiceAt, lang }` | the copy to send, 4 s longer; drawn at `scale: 2/3` |
| `mark`, `plaque`, `outro`, `card` | see `share/` | the parts of the copy and the card with a picture |

`calculateMetadata` puts into the props what the engine reads: `choiceAt` (the second the cards come, or null), `branchTimes`
(`{ wrong: [from, to], right: [from, to] }` or null), `shotTimes`. What does not fit together in an episode of data is an error
with a list of what is wrong.

## Adding

- A scene made of data: `../skill/SKILL.md`, no code is needed.
- A look: an entry in `../skill/looks/index.json` and `looks/info.ts`, a file with its sample here, its frame in `looks/index.ts`, how it
  paints in `scenes/paint.ts` (`PAINTERS`, `MANNER`).
- A scene made of code: a world 1080×1920 with an entry in `sets/catalog.ts`, then `node remotion/dev/catalog.mjs`.

## Looking and checking

```bash
node remotion/dev/scenes.mjs --scenes home/kitchen,kompas/deck --looks ink,riso --out <folder>   # stills of scenes
node remotion/dev/scenes.mjs --samples                                                          # assets/looks/<look>.jpg
node remotion/dev/storyboard.mjs --stories kompas --out <folder>                                # a still of every shot
node tests/shoot.mjs --app . --out <folder> --lang ru --count 5 …                               # whole trials
node tests/whole.mjs --app . --out <folder> --way later                                         # the ways of the app, drawn
node --test tests/*.test.mjs
```
