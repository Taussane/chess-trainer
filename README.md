# Chess Strategy

A mobile-first chess trainer around a **Position of the day** (one master position a day, Candidate moves and Move selection in turn, its score to share), two exercises, **Candidate moves** and **Move selection**; an **Opening trainer** for your repertoire (ready-made openings at three depths, your Lichess studies, what your games show) and a **Strategy explorer** that reads the imbalances (who has the edge in material, pawns, space, activity, king safety and threats). The beta keeps the classic home (Rush, the daily routine, Imbalance reading) behind Profile › Beta. Free and open: positions from master games, and from your own Lichess and Chess.com games. In English, French, German, Spanish and Italian (the browser's language first, then the player's choice).

The project has two parts:

1. **The app** (`app/index.html`): a single page. Its data (training positions, master games, opening names and popularity, piece images) is kept apart in `app/data/`, one file per block, and put back in by the build (`scripts/appsrc.py` / `appsrc.js`: scripts that rewrite a block read and write through them). The Opening trainer's code is in `app/trainer/` (`lines.js` the data and its rules, `games.js`, `study.js` the Lichess study, `openings.js`, `import.js`), put in the same way. It runs as a website (`index.html`, served by GitHub Pages) and inside Claude, where it was first built.
2. **The position finder** (`finder/`): turns games from the library into training positions, using the rules in `finder/rules.js`.

On the website, players **log in with Lichess** (Lichess's own sign-in, OAuth with PKCE: no password reaches the site, nothing asked beyond the public profile) or, without a Lichess account, **with Google**. In the Profile they can add a Chess.com username (Chess.com offers no sign-in to other sites yet, so its public games are read through the account server). The last 100 games of each site, bullet to classical, then sync by themselves, with Lichess's analysis where there is one. Inside Claude, where the page can't reach Lichess, players download their games file and add it. Either way the app finds positions in the games itself, in the browser.

## The website

`index.html` at the top of the repository is the app wrapped as a full web page, built by `python3 scripts/build-site.py` (`npm run site`). Edit `app/index.html`, then rebuild; `tests/website.py` fails when `index.html` is out of date.

GitHub Pages serves it: Settings › Pages › Deploy from a branch › `main` / root. Without logging in, progress stays in the browser; logged in, it is saved to the player's account (below). The site also serves the guides (`learn/`, `fr/guides/`, `de/anleitungen/`, `es/guias/`, `it/guide/`: one page per exercise, and the FAQ), `privacy.html` and `terms.html` (and their `-fr`, `-de`, `-es`, `-it` versions), all built by `scripts/build-pages.py`, which `build-site.py` runs; inside the app they open as a page, like Settings.

How accounts and game sites work: `docs/accounts.md`.

## Accounts (the account server)

`worker/` is a small Cloudflare Worker with a D1 database: players log in with Lichess or Google on the website, and their progress and games are saved to their account, on every device (design: `docs/accounts.md`; privacy: `privacy.html`). Cloudflare deploys it from this repository on every push. Its address is set in `app/index.html` (`/*API_BASE*/`); left empty, everything stays in the browser.

Tests run it here without Cloudflare (`worker/test/local.mjs`: the same code on Node's built-in SQLite, with stand-ins for Lichess, Google and Chess.com): `npm run test:server` for its rules, `tests/accounts.py` for the website with it.

One-time setup on Cloudflare:
1. Storage & databases › D1 › Create database `chess-trainer`; put its Database ID in `worker/wrangler.toml`.
2. Workers & Pages › Create › Import a repository › this repository. Root directory `worker`; deploy command `npx wrangler d1 migrations apply chess-trainer --remote && npx wrangler deploy`.
3. For "Log in with Google": a Google Cloud OAuth client (Web application; authorised JavaScript origin `https://chessstrategy.org`, redirect URI `https://chessstrategy.org/`); its client id (now `156223514087-…apps.googleusercontent.com`) goes in `worker/wrangler.toml` (`GOOGLE_CLIENT_ID`) and in `app/index.html` (`/*GOOGLE_CLIENT_ID*/`). Empty: the Google button doesn't show.
4. Put the Worker's address in `app/index.html` (`/*API_BASE*/`, now `https://chess-trainer-api.sauveur-guillaume.workers.dev`) and rebuild the site.

## Layout

| Folder | What it holds |
| --- | --- |
| `app/` | The app. Positions live between `/*POOLS*/` and `/*END POOLS*/`, the master games' moves (for the Lichess button) between `/*GAME_MOVES*/` and `/*END GAME_MOVES*/`, their dates and events between `/*GAME_INFO*/` and `/*END GAME_INFO*/`; `inject.py` writes them all (the last through `scripts/master-info.py`). The test positions (`scripts/make-test-positions.js`) are pasted after `/*TESTS*/`. |
| `library/` | Source games as PGN, moves only. `gm-classics.pgn` holds the master games in use (1,179, the 2026 match the last added: `FROM=` in `scripts/masters-pass.js` adds new games' positions without passing the others again; in events of more than two players, the winner's games only): first, all 355 of `wch-matches-all.pgn` (the decisive classical World Championship match games of 30+ moves, 1886–2024), then all 366 of `wch-draws.pgn` (the same matches' drawn classical games of 30+ moves; the finder keeps only their positions 0.50+ from equal: `drawMinEval` in `finder/rules.js`); `Added` is the day a game joined the library (newer additions are offered first); `EventShort` is a short, tidied event name shown above the board (`scripts/master-info.py` copies it and the date into the app); the `Tags` header says which collection a game belongs to: `gm-annotated`, `fischer-my-60-memorable-games` and `tal-life-and-games` (the last two from the CC0 collection at github.com/brianerdelyi/ChessPGN). |
| `finder/` | `finder.js` (master games), `own.js` (a player's own games, offline, to gauge the rules), `lib.js` (what both share: engine, saved searches, phases, grades, choosing positions), `rules.js` (every threshold), `report.js` (statistics, master output only), `inject.py` (copies the master pools into the app). |
| `data/` | The latest master finder output: `pools.json` (positions with their measurements and the rules version) and `stats.json` (per game, with its moves). |
| `tests/` | Browser tests with a stand-in engine (needs `pip install playwright`); `npm run test:quick` runs the ones to run before every push (`tests/quick.sh`: the trainer's, `board_layout.js` (every board screen's board, bar and panel in the explorer's place, at 4 sizes, English and French), `repertoire_state.js` (what's kept follows what it depends on and survives a reload), smoke, docs, website), stopping at the first failure; `npm run test:all` runs them all, after the account server's own tests (`worker/test/api.test.mjs`). The exercises: `smoke.py` (a few positions of each), `edge_cases.py` (the test positions: checks, en passant, castling, promotions), `engine_down.py` (no Check without the engine), `lichess_link.py` (the Lichess button opens the whole game at the right move). Your games: `my_games.py` (`lichess-sample.pgn` read as the Lichess sync reads it, background analysis, ratings, your positions in the exercises), `pgn_import.py` (games read in full; games saved cut short completed), `fast_start.py` (positions from Lichess's analysis at once, checks before scans, waiting states), `load_speed.py` (190 saved games load without freezing the page). What comes next: `played_today.py` (a position played today isn't offered again today), `review_fixes.py` (results paging, unrecorded reviews, removed games, routine skipping, engine watchdog), `selection.py` (your positions: the 100-game core list, Replay's 10%, games leaving the list), `my_positions_order.py` (the same order for master games, by the day they joined the library; the Replay cap), `profile_replay.py` (the profile, missed positions, the chart). `aspects.py` (Imbalance reading: the six imbalances, their grades, drawn on the board). `first_visit.js` (a first visit opens on Move selection; a returning one on the home screen). `docs.js` (the FAQ, privacy and terms open inside the app). `rush.js` (Rush: the home page's switch, a run with its reviews and clock, the end page, a mixed run). `sf_eval.js` (the port of Stockfish 10's evaluation against the engine's own tables, `sf-eval-ref.jsonl`). `redraws.js` (every screen's animations and hints under constant redraws: nothing restarts or jumps). With the real engine: `engine_rules.js` (the evaluation rules, timed: how long each review and Move selection's moves wait; the rules are listed in the app above `LIVE_DEPTH`). `engine_edge.js` (leaving a review early, the engine failing or hanging mid-review, rapid switching, a quick routine). `back_button.js` (the phone's back button goes up one level at a time). `offline.js` (without internet: opens after one visit, in its latest version, and plays; `sw.js`). `engines.js` (the games' analysis with 1 to 3 engines: every position once, the screen kept on only meanwhile). `play_app.js` (inside the Google Play app: no donations). `csp.js` (the website's Content-Security-Policy blocks nothing the page needs). The website and accounts: `website.py` (the page, games synced from a stand-in Lichess), `lichess_login.py` (Lichess's sign-in, checked like the real one), `accounts.py` (devices, Chess.com, logging out, deleting the account, against the account server), `google_login.py` (Google login, connecting Lichess, merging accounts). `chesscom-sample.pgn` and `lichess-sample.pgn` are their games. `npm run test:journeys` (`tests/journeys.sh`, about 8 minutes): the Opening trainer's whole journeys, live and beta, with the owner's real studies (`library/repertoire/`, read independently into `tests/data/studies-expected.json`) and Lichess's real explorer figures (`tests/data/lichess-figures.json.gz`, fetched 21 Dec 2026 on the owner's device by Profile › Beta › Download: blitz, rapid and classical), Lichess stood in at the network. |
| `vendor/` | chess.js 0.12.1 (BSD licence), the same version the app loads. |
| `scripts/` | `build-site.py` builds `index.html`, and `beta/index.html` (chessstrategy.org/beta/: the same page with features being tried switched on, `BETA` in the app; not linked, not indexed); `build-pages.py` builds the guides, FAQ, privacy and terms in the five languages (German, Spanish and Italian text in `guides_more.py`, privacy and terms in `pages/`) and the sitemap; `setup-stockfish.sh` downloads Stockfish 19 into `engine/` (not committed); `master-info.py` copies each master game's date and `EventShort` into the app; `make-test-positions.js` and `make-lichess-sample.js` build the test data. `strategy-pass.js` picks Imbalance reading's master positions; `starters.py` the first positions offered to a new player; `candidates-pool.js` Candidate moves' (always three to find); `masters-batch.js` runs the master searches on a faster computer; `inline-sf-eval.py` copies `app/sf-eval.js` (Stockfish 10's evaluation, ported) into the app, `sf-eval-ref.js` records its reference. `guide-shots.js` retakes the guides' example screens (`learn/img/`: phone upright, sideways and desktop, five languages); `piece-css.py` embeds the board's pieces (the Caliente set, `vendor/pieces/caliente/`) in the app. |
| `worker/` | The account server (Cloudflare Worker + D1): `src/index.js`, `migrations/`, `wrangler.toml`, `test/`. |
| `docs/` | `accounts.md`: how accounts and game sites work. |

The rules are explained in plain words in the **Position finder rules** document (kept outside the repository, in Claude Docs). When a rule changes, change `finder/rules.js` and the doc together, and bump `VERSION`.

## Rebuilding the positions

```sh
npm run setup:engine          # once: downloads engine/stockfish
npm run find                  # runs the finder on library/gm-classics.pgn into data/ (the app's own engine in a headless browser, 1.2 s per search: about 2 minutes per new game; needs playwright and the site built)
node scripts/masters-search.js 0/2 [minutes]   # (and 1/2) more master positions for Candidate moves (12 half-moves apart) and Move selection (6): goes on where it stopped; `status`, then `write`. About 9.5 hours on 2 cores for all games
node scripts/candidates-pool.js   # Candidate moves' positions (3 or 4 good moves in the top 5), from data/candidates-3.json: pool, positions of the day, candidates-evals.json (found by candidates-search.js, checked by candidates-verify.js)
node scripts/final-evals.js 0/2   # (and 1/2, then write) after a change to Move selection's pool: the evaluations its four moves are chosen and graded with, the positions that fit, the positions of the day (about 45 minutes on 2 cores)
npm run report                # prints the statistics
node finder/baseline.js data/pools.json   # how a no-thinking player scores (50/50, random top-5 move, random order)
npm run inject                # copies data/pools.json into app/index.html
node scripts/strategy-pass.js # Imbalance reading's positions (about an hour)
python3 scripts/starters.py   # the first positions offered to a new player
node scripts/starters-build.js    # rep-starters.json, the Opening trainer's 24 ready-made openings (about 25 minutes, see its header)
python3 scripts/starters-check.py FILE.json   # a new one against the site's: sizes, common replies left out, the owner's studies
npm run site                  # rebuilds index.html from the app
npm run check                 # before every push: the tests a change needs, chosen from the files changed (under a minute; add names for an area: npm run check games)
npm run test:quick            # a batch of changes done: the main tests, two at a time
npm run test:release          # before going live: everything about the trainer, at length
npm run test:all              # every test
```

Every engine search is kept in `finder/.cache/searches.jsonl` (not committed), so a re-run only analyses what it hasn't seen: trying a rule change on games already analysed takes seconds. Delete the file to start fresh.

To run on other games: `node finder/finder.js <games.pgn> <out-dir> [regex on "White - Black"]`, or for one player's games `node finder/own.js <games.pgn> <player> <out-dir>`.
For a quick trial with other rules, copy `rules.js`, change it, and run with `RULES=/absolute/path/to/copy.js` (a relative path is read from `finder/`) and an output folder other than `data/`.

## Licence

Free software under the GNU Affero General Public License v3.0 (`LICENSE`): anyone may use, study, change and share it, and any modified version offered to others, including as a website, must share its source under the same licence. Third-party parts and their licences (chess.js, Stockfish, scalachess's game phases) are listed in `THIRD_PARTY.md`.

## Shared links' pictures

On the beta, a shared position's link is `go.chessstrategy.org/<id>`: its preview in a chat is a picture of the board, drawn by the account server (`worker/src/card.js`) from ready-made parts (`worker/src/card.bin`). After changing a title, an exercise's question, the logo or the pieces: build, then `NODE_PATH=$(npm root -g) node scripts/share-card.js`. Test: `tests/share_links.js`.
