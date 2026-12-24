# The fonts of the picture

An episode is drawn without the network: the fonts are here and go into Remotion's bundle as files
(`remotion/lib/fonts.ts`). Taken once from Fontsource (the same fonts as Google Fonts), packages 5.3.0, the subsets
`latin`, `latin-ext`, `cyrillic`, for Inter `vietnamese` too. All are under the SIL Open Font License 1.1, its texts are in
`licenses/`.

| Family | Files | Weights | Package | Where in the picture |
|---|---|---|---|---|
| Inter | `inter-*-wght-normal.woff2` | variable, 100–900 | `@fontsource-variable/inter` | subtitles, plates, the sign, the ending |
| Inter, Vietnamese | `inter-vietnamese-{700,800}-normal.woff2` | 700, 800 | `@fontsource/inter` | everything in Vietnamese |
| Montserrat | `montserrat-*-wght-normal.woff2` | variable, 100–900 | `@fontsource-variable/montserrat` | headings, the cards of a fork, THE END |
| Caveat | `caveat-*-wght-normal.woff2` | variable, 400–700 | `@fontsource-variable/caveat` | handwriting: a log, notes |
| Press Start 2P | `press-start-2p-*-400-normal.woff2` | 400 | `@fontsource/press-start-2p` | the look “pixel” |
| PT Serif | `pt-serif-*-700-normal.woff2` | 700 | `@fontsource/pt-serif` | the look “papercut” |
| IBM Plex Mono | `ibm-plex-mono-*-{500,700}-normal.woff2` | 500, 700 | `@fontsource/ibm-plex-mono` | the look “ascii” |

These have the letters of eleven languages of the fourteen. Vietnamese is written in Inter in every look: the others have
not all of its letters, and half a word in another font is seen at once. Hindi, Bengali and Urdu are written in the
computer's own fonts (`remotion/lib/writing.ts` names them for macOS, Windows and Linux with Noto): there are no files
for them here yet.

No font has ① and ②: the picture draws them itself (`Circled` in `remotion/lib/kit.tsx`).
