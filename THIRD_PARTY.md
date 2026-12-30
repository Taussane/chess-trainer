# Third-party notices

Chess Strategy is licensed under the GNU Affero General Public License v3.0 (see `LICENSE`). It uses or adapts the following, under their own licences.

## chess.js 0.12.1

Move generation and validation. Loaded by the app from a CDN; a copy is in `vendor/chess.js/` with its licence (BSD 2-Clause).

## Stockfish

The chess engine. The app searches with Stockfish 19 (the "lite, single-threaded" WebAssembly build of stockfish.js by Nathan Rugg, copied in `vendor/stockfish/`; source: https://github.com/nmrugg/stockfish.js/tree/v19.0.1), with Stockfish 10 (JavaScript build, from a CDN) as a fallback. `app/sf-eval.js` is a JavaScript port of Stockfish 10's evaluation (the multi-variant fork by Niklas Fiekas), under the same licence. The position finder uses the official Stockfish 19 build, downloaded by `scripts/setup-stockfish.sh` and not stored here. Stockfish is licensed under the GNU General Public License v3.0: https://github.com/official-stockfish/Stockfish

## Chess pieces: Caliente set

The board's pieces, and the king of the app icon (`icons/`), are "caliente" (`vendor/pieces/caliente/`, with its licence file, embedded in the app by `scripts/piece-css.py`), by Leonid Gordenin "avi" (https://github.com/avi-0/caliente), licensed under Creative Commons Attribution-ShareAlike 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Changes: the files were renamed (`kw.svg` to `wK.svg`, and so on) and stripped of editor data (Inkscape metadata, unused ids, shorter numbers); the drawings are unchanged. The app icons put the white king on a yellow square. These files and icons remain under CC BY-SA 4.0.

## Chess pieces: Cburnett, Merida and Chessnut sets

Settings, Pieces offers three more sets, served as files from `vendor/pieces/<set>/` (each folder has its licence note), unchanged, from the Lichess project (https://github.com/lichess-org/lila, `public/piece/`): "cburnett" by Colin M.L. Burnett and "merida" by Armando Hernandez Marroquin, both under the GNU General Public License, version 2 or later; "chessnut" by Alexis Luengas, under the Apache License 2.0 (its full text in `vendor/pieces/chessnut/LICENSE.txt`).

## scalachess: game phases (Divider)

The game-phase detection (middlegame and endgame starts) in `finder/lib.js` and `app/index.html` is a port of `Divider.scala` from scalachess (https://github.com/lichess-org/scalachess), under this licence:

Copyright (c) 2012-2014 Thibault Duplessis

The MIT license

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished
to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

## Lichess

The winning-chances curve used to grade moves follows the one Lichess publishes for its accuracy figures. Lichess (https://lichess.org) is free software under the GNU Affero General Public License v3.0. Games are downloaded from Lichess through its public API. The Lichess logo (`vendor/lichess-logo.svg`, inlined in the app's login buttons) comes from lila (`public/logo/lichess.svg`), under the same licence.

## Chess.com

Chess.com games are read through Chess.com's public API (by the account server). The Chess.com pawn (`vendor/chesscom-logo.svg`, inlined in the app's account section) is a trademark of Chess.com, used only to name the site. The SVG file comes from https://github.com/homarr-labs/dashboard-icons (Apache License 2.0). This project is not affiliated with Chess.com.

## Master games

`library/gm-classics.pgn` holds moves only (no annotations): the World Championship match games from the PGN Mentor event files (https://www.pgnmentor.com/files.html). Game scores are facts, not covered by copyright.

## Inter

The Inter typeface (https://github.com/rsms/inter), copyright 2016-2023 The Inter Project Authors, is used under the SIL Open Font License 1.1. `vendor/fonts/inter/` holds Latin subsets in WOFF2; its license is in `vendor/fonts/inter/COPYRIGHT.txt`.

## Google Play badge

`vendor/google-play/` holds Google's "Get it on Google Play" badges, unaltered, in the app's five languages, used under its badge guidelines (https://partnermarketinghub.withgoogle.com/brands/google-play/google-play/lockups-icons-badges/): at least 28 px high, with a quarter of its height left clear around it. Google Play and the Google Play logo are trademarks of Google LLC.
