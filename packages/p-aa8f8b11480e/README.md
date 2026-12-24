# Stories for the Feed

What the app «Лента» (`p-8711b037a2db`) tells by: its stories in fourteen languages, the scenes and places they are shot in, the
looks, the voices it knows, the rules an episode is written by and what may not be in one. Texts and nothing else.

People never see this package. DuoWave brings it with the app and renews it by itself, without a question and without an update of
the app; in the settings of «Лента» there is a switch for that. The app reads a new version through before it takes it, and takes it
between two episodes (`engine/texts.mjs`). A DuoWave older than `minGateway` does not know such packages: there the app tells by the
copy it came with, its folder `skill/`.

## To change something

1. Change the files in `content/`. What each of them is for: `content/SKILL.md`. A story, a scene or a word inside a picture needs its
   words in all fourteen languages.
2. Check them with the app that lies beside:

   ```bash
   cd ../p-8711b037a2db && FEED_SKILL=../p-aa8f8b11480e/content node --test tests/
   ```

   Look at new scenes and places as pictures: `node remotion/dev/scenes.mjs`, `node remotion/dev/places.mjs` there.
3. What the app of today cannot do yet, a sound, a look, a kind of camera, gets `"since": "<the first version of the app that can>"` in
   the story, the scene, the place or the look: an older app leaves it out.
4. Give `manifest.json` a new `version`: the last number for mended words, the middle one for new stories and scenes. The first one only
   when the app of today cannot read the files any more; then the app asks for it in its own manifest (`"content": { "version": "^2" }`).
5. Before the app itself comes out, take the texts into it: `node tests/copy.mjs` there writes `skill/` and `skill/copy.json`. Its tests
   say when the copy is old by the number but not by the words.

`node tools/check.mjs` in the root of the repository checks the files and that the app can read this version.
