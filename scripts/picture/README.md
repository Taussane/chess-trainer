# The picture reader (picture-net.bin)

What reads a board's 64 squares in Load a game's camera (`app/picture.js`): a small network (about 120,000 weights on 8 bits, 32 by 32 grey squares, 13 answers), trained on drawn boards only: random positions, colours, textures, highlights, arrows, coordinates, blur and compression.

- `gen.py BOARDS SEED`: draws the training boards, from the freely licensed piece sets of [lila](https://github.com/lichess-org/lila) (`TRAIN`; see its COPYING.md) and its board textures. The sets in `TEST` are never trained on: they measure how it does on pieces it hasn't seen.
- `train.py PASSES`: trains (needs `pip install jax optax cairosvg pillow`), saying the score on each `TEST` set. It goes on from `v/net1.npz`; from nothing, start with `init(…)`.
- `export.py`: writes `picture-net.bin`. After a change, raise `?v=` in `picLoadNet`.

The paths in them are those of the workspace they ran in (`/home/claude/work`, with lila cloned there). Made on 28 Dec 2026: 28,500 boards, about 30 minutes on two cores. Test: `tests/explorer_picture.js`.
