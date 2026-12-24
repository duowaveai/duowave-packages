---
name: feed-episodes
description: Makes episodes of the Feed, a vertical mini-series with a fork at the end of every episode. Use to begin a series, to write its next episode, to check a script, or to add a story, a scene or a rule to the Feed.
---

# How the Feed makes an episode

An episode is a vertical film, 1080x1920: a voice, a drawn picture, music, and at the end a question with two ways. The person
chooses one, and the next episode goes on from there. Everything is made on the person's own computer.

## What to read, and when

| Step | Read |
|---|---|
| Which stories there are, and what they are like | `stories/index.json` (marks), `stories/<language>.json` (words) |
| A new story, when none of ours is left | `worlds/parts.json`, `writing/beginnings.md` |
| The text of an episode | `writing/rules.md`, `notes` in `stories/<language>.json` |
| The answer the engine takes, sounds and music it knows | `writing/format.md` |
| Who is in a series, who has what and who knows what | `writing/record.md` |
| How the voices sound and whom they suit | `voices/voices.json` |
| Where it can be shot | `scenes/*.json`: `about`, `states`, `spots`, `texts` of each scene; for a look with depth only those that have a place in `places/*.json` |
| How it is drawn | `looks/index.json` |
| What code will check | `checks/limits.json` |

## The order

1. **Choose the story.** Code does it (`engine/pick.mjs`): the first three have nothing in common, the fourth is near what
   caught the person, the fifth is far from everything. Do not choose by your own taste.
2. **Write the text.** The situation first, the words after. A first episode is 20 to 45 seconds long.
3. **Shoot it in scenes.** A shot is a scene, a spot in it and the word it begins on.
4. **Check it.** The engine refuses a scene, a spot, a state or a sound that does not exist, a text that is too long and words
   the feed does without. What it says is what to put right.
5. **Watch it.** The first two seconds move, the subtitles cover nothing that matters, both ways are clear without the voice.

The engine does the rest: a voice for everybody who speaks, sounds and music made for this very episode, drawing, loudness, the
cover, the feed. The voices it finds by the record: a man or a woman, how old, of what temper. What the person chose stays.

## Two ways to make one

- **By data**, the usual way: one JSON object as in `writing/format.md`. The engine makes the whole picture out of it.
- **By code**, the director's way: a folder with a Remotion component. The tools of the app: `feed_guide` says what series is on
  and how the library works, `feed_check_episode` puts the episode together and draws three frames, `feed_render_episode` voices
  it, draws it and puts it into the feed.

## To add something of your own

- **A story:** marks in `stories/index.json`, words in every `stories/<language>.json`. The marks have to differ from what there
  is already, a genre has no more than six stories. With a script of ours a first episode needs no model at all.
- **A scene:** a JSON file in `scenes/`, simple shapes in layers. Any flat look can paint it, so one scene is seven pictures. See
  `node remotion/dev/scenes.mjs` in the app: it draws every scene in every look. The captions stand at 1240 to 1360 of the
  frame's 1920, the line with the place and the time at 250 to 310: a face goes between them or under the captions. A
  spot's point stands in the middle of the frame, or at the height `cy` when the spot has one.
- **A place:** the same scene with depth, in `places/`: bodies with a size and a stuff, lamps, people, and an eye, a camera, for
  every spot of the scene. The states mean the same as in the scene, so every script goes on working. An eye that follows somebody
  says where to in `when`, and so does each of its `also`. What is seen through a window needs a body of its own (`above`) for
  «Островок», which cuts away all that stands behind a wall. See `node remotion/dev/places.mjs` in the app.
- **A voice:** a card in `voices/voices.json`: `sex`, `age` and `temper` in the words of the record. Without a card the engine
  listens to the voice once and knows only how high it is.
- **A rule:** one sentence in `writing/`, with an example of what is wrong and what is right.

What the person has watched, chosen and rated is not here and never goes out of the computer.
