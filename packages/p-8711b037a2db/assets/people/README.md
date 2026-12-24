# People of the looks with depth

Read by `remotion/depth/people.ts`. An episode is drawn without the network, so everything a person is made of is here.

| File | What it is |
|---|---|
| `man.figure` | a body: points, bones, the faces it can make. Made of `Male_Adult_03_facial.fbx` |
| `men.moves` | recorded movements: `walk`, `stroll`, `stand`, `look`. Made of `m_walk_slow_01`, `m_walk_neutral_01`, `m_idle_breathe_01`, `m_idle_look_around_01` |
| `man-body*.jpg`, `man-head*.jpg`, `man-hair.webp` | its skin and clothes: the colour, `-form` the small bumps, `-shine` how rough it is |

All of it comes from the Microsoft Rocketbox avatar library, https://github.com/microsoft/Microsoft-Rocketbox, under the
MIT licence (`LICENSE.txt`). The raw files of one person are about 95 MB and are not kept here.

## Another person

1. `node remotion/dev/people.mjs --from <folder> --figure <person>.fbx --to assets/people/<name>.figure`, and the same with
   `--moves walk=…,stroll=…,stand=…,look=…` for the movements of a woman (`f_…`) or a child.
2. The pictures: colour of the head 1536 pixels, of the body 1024, `-form` 1024, `-shine` 512 and grey, all JPEG of quality
   82 to 86; the hair with its transparency as WebP, 1024 by 512.
3. The names in `load()` of `remotion/depth/people.ts`, and `who` in a place.

Colours of the coat and the trousers are changed by the place, the pattern of the cloth stays.
