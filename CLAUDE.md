# Infinitian

Browser games starring Inky the octopus. Plain HTML and JS: no build step, no package.json. GitHub Pages serves this folder's `main` branch; `worker.js` is the one server (Cloudflare Worker `deepcut-answers`, free plan).

Use this map to go straight to the right file. Grep for a name, then read only the lines around it. Update the map when files are added, renamed or change jobs.

## Don't read these whole

- `infinitian.html` (511 KB): the line starting `const DATA=` alone is about 420 KB. Never print it. Use `grep -n ... | cut -c1-200` and read line ranges after it.
- `hopper-core.js` (166 KB): long packed strings in `POOL*`, `SCORES*`, `DAYS*`. Always `cut` grep output.
- `worker.js` (122 KB): the `CATEGORIES` line is 10 KB. Find the class or function first.
- Data: `answers.json`, `big/*.json`, `plot*.json`, `geo-land.json`, `tools/brain/*.json`, `tools/raw/`, `tools/*.txt`.
- `.claude/worktrees/` holds an old copy of the whole site, and `videos/` is reels. Leave both out of searches.

## Which file does what

| Game | Page | Scripts |
|---|---|---|
| Home page | `index.html` | `ocean.js` (scrolling ocean) |
| Infinitian / Daily Dive | `infinitian.html` (code is inline) | `golf.js` (Deep Golf), `spree.js` (Fishing Spree and duels) |
| Hopper (was "Island Hopper") | `hopper.html` | `hopper*.js`, below |
| Snowdown (skiing) | `snowdown.html` | `snowdown*.js`, below |
| Hopper map editor | `hopper-edit.html` | `hopper-edit.js` (rules, saving), `hopper-edit3.js` (3D view), `club.js` (accounts) |
| Geo Dive | `geo.html` | `geo3d.js`, `geo-config.js` (Google Maps key) |
| Draw the Plot, Infinite Wordle, Erk-Phone, Arch Strike | `plot.html`, `wordle.html`, `erk-phone.html`, `arch-strike.html` | mostly inline |

Shared: `daily.js` (what each daily has today, days in a row, the share button; used by every page with a daily and the home page's list of today's games), `lobby.js` (public lobbies and parties; its API is at the top of the file), `scene.js` (sea backdrop), `names.js` (rude-name filter, and the gamertags of players without a name), `chat.js` (chat filter), `blocked.js` (answers never allowed). `worker.js` imports the last three and `hopper-core.js`. `local-judge.js` is a leftover that only cleans old caches.

`golf.js` and `spree.js` use globals from `infinitian.html` (their comments still say `index.html`).

### infinitian.html, in order

Find a part by grepping for its name: `const DATA=` (questions and answers) → `loadBig` (long lists) → `match`, `find`, `indexing` (answer matching) → `curve`, `tier` (points) → sound → `home`, `start`, `ask`, `finish`, `landed`, `results` (the dive) → `dailyPrompts`, `SCHED` (daily questions) → `dailyReport`, `statsScreen` → `partyPlay`, `spreeTurn` → `octoSrc`, `const Sea=`, `draw` (pixel ocean) → `askJudge`, `applyExtra` (AI judge).

### Hopper

- `hopper-core.js`: maps, ground, car physics, Inky's driving, ghosts. No graphics; shared by the page, the server and the tools.
- `ENDDAY` in `hopper-core.js` is the first daily with the new rules: corkscrews only at the finish, fewer trees, new sea and village things, and the heavier car (it grips in corners; `loose` in `NEW` makes it slide only after a hard sideways hit). `P.G.mid` and `P.old` keep earlier dailies exactly as they were. `boardOf(day)` gives each daily its board letter; use it instead of `BOARD` for dated days.
- `hopper-core3.js`: the frozen v3 map maker, for old links.
- `hopper.js`: the game loop, menus, replays, leaderboard. Nearly all of it is inside `main()`.
- `hopper-art.js` props, ground, sky · `hopper-build.js` wonders (loops, castles) · `hopper-cars.js` cars and paint · `hopper-look.js` light, water, effects
- `hopper-scene.js`: the big sights on seed maps from `ENDDAY` on: time of day, sea life, train, village life, waterfall, volcano. Looks only and never solid, so changing it needs no new `BOARD` and no worker deploy. `sights(P)` picks them; `TIMES` in `hopper-art.js` has each time's light.
- `hopper-party.js` parties and 3D lobby · `hopper-live.js` live players and chat · `hopper-shop.js` garage and coins · `hopper-controls.js` control settings · `hopper-plan.js` Plan Run (the drone and its red line)

### Snowdown

- `snowdown-core.js`: seeded mountains, ski physics, sabotage effects, ghosts. No graphics; shared by the page, the server and the tool. Changing how a mountain is built or skis means raising `BOARD`, which empties the day's leaderboard.
- `snowdown.js`: the game loop, menus, replays, leaderboard · `snowdown-map.js`: the picture of the run on the menu · `snowdown-party.js`: parties, fighting, sabotages, chat
- `snowdown-art.js` skiers and the piste · `snowdown-world.js` ridges, forest, chairlift, village, sky (out of the skis' reach) · `snowdown-snow.js` fluffy snow, deep tracks, powder · `snowdown-gear.js` outfits and coins

### worker.js

Routes are in `export default { fetch }` near the top.

- Judge: `check`, `ask`, `PROVIDERS`, `AnswerBook` (verdicts, approved answers), `Budget`, `JudgeHub` (helper PCs)
- Scores: `daily` + `DailyBoard`; `hopper` + `HopperBoard` (`ski` uses it too); `club` + `Club` (editor accounts and maps)
- Multiplayer: `PartyRoom`, `LobbyIndex` (room list, who's online), `DuelRoom`, `ArchRoom`, `LiveRoom` (Hopper daily), `CastRoom` (Cast Games: a TV and its phones; the pages are in `logdegretgithubweb/castgames`)

Settings and Durable Object bindings are in `wrangler.toml`. A new Durable Object class needs a binding and a new migration tag there.

### Tools (each file's top comment says how to run it)

- Questions: `add.mjs` (every mode now), `daily.mjs` (dated daily batch). Both edit `DATA` in `infinitian.html` and `CATEGORIES` in `worker.js`, which must stay in step.
- Answer lists: `build.mjs` rewrites `big/`, then run `brain.mjs`, then `check.mjs`.
- `answers.mjs`: run daily by GitHub Actions, which commits `answers.json` to `main`. Pull before pushing.
- Snowdown mountains: `snowdown-seeds.mjs` (a bot skis every one).
- Hopper maps: `hopper-six.mjs` (v6, current), `hopper-seeds.mjs` (v5), `hopper-days.mjs` (v4), `hopper-clips.mjs` (clipping check).

## Run and test

Local servers are in `.claude/launch.json`: `static` (site, port 8765) and `judge` (worker, port 8787).

```bash
node tools/check.mjs         # answer matching; run before pushing changes to answers or matching
node tools/check-judge.mjs   # worker.js with a pretend AI and database
node tools/check-names.mjs   # name filter
```

## Rules that are easy to break

- **Cache versions:** scripts load as `file.js?v=N`. After changing one, raise its `N` everywhere it's loaded (`grep -n "file.js?v=" *.html *.js`). Two different versions of `hopper-core.js` on a page load it twice.
- **Publishing:** pushing `main` puts the site live, and forks copy it hourly. The worker is separate: `npx --no-install wrangler deploy`. Changes to `worker.js`, `hopper-core.js`, `snowdown-core.js`, `names.js`, `chat.js` or `blocked.js` need a worker deploy too. Ask before publishing either.
- **Old Hopper maps must not change:** leaderboards belong to exact maps. Raising `BOARD` or `MAPS` empties today's leaderboard, so do it at midnight New York time.
- **Dailies come from lists:** the daily Wordle, Geo Dive and Draw the Plot are picked from `WORDS`, `PLACES` and the topics in `plot.json` by name (`Daily.picks`). Adding or removing one reshuffles every day, today too, so publish those at midnight New York time. Geo Dive is the exception: add places at the end of `PLACES` with a line in `GREW` (in `geo.html`), and the daily waits for that day.
- **Fair times:** cars differ in looks only.
- **Free Cloudflare limits:** 1,000 KV writes and 5 million Durable Object rows read a day. No full-table scans or `COUNT(*)` per request.
- **School players:** many share one internet address and use weak computers. Size per-address limits for a whole school, and keep a light version of heavy effects.
- **Kids play this:** anything players write that others see goes through the filters, on the server as well as the page.
- Days change at midnight New York time.
- This folder is a public website: no secrets in any file here, including this one.
