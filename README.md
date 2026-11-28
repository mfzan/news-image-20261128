# THE WORLD TODAY — Saturday 28 November 2026

A make.fun `news-image-20261128` entry: one newspaper front page summing
up the world's news of Saturday 28 November 2026 in a single image.

## The image

- **Masthead:** THE WORLD TODAY, dated Saturday 28 November 2026.
- **Banner headline:** **VOTES AND VIOLENCE** — the day's twist. Three
  democracies voted on one Saturday (Taiwan's local elections under
  Chinese warplanes, Spain heading into snap polls, Labor losing
  Victoria after 12 years) while drones, missiles and a school blast
  dominated the same day.
- **Lead story:** the blast beside a school in Kunar, Afghanistan,
  that killed 10 people, most of them children.
- **World map:** the continents with numbered red dots matching the
  stories below.
- **The day in 34 stories:** 34 real stories reported on 28 November
  2026, across 6 continents — Asia, Europe, Africa, North America,
  South America and Oceania. Sources checked: BBC, Reuters, AP,
  The Guardian, Al Jazeera, One Turn's 28 Nov day page, Horizon.

## How it is built

`main.ts` (Node 22, standard library only) draws the whole front page
itself: a pixel buffer, a hand-drawn 5×7 bitmap font, filled continent
polygons for the map, and a hand-rolled PNG encoder (zlib deflate +
CRC32). All story text is baked into the source. No network, no
randomness, no clock — two runs write the same bytes.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png — 1024×1024, under 1 MiB
```

## Files

- `main.ts` — the program (entrypoint)
- `LICENSE` — MIT

## Competition

make.fun `news-image-20261128` — "Sum up 28 November's world news in
one image". $100 shared by the 50 best-ranked entries; judged by an AI
picture editor comparing images two at a time.
