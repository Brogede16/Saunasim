# Sauna Empire v2

A cosy sauna tycoon in a block-built voxel 3D world. It is built **mobile first**: a phone held upright is the main target, and wider screens get a roomier layout.

The venue simulation, prices, guest routes, construction footprint and saves remain data-driven. The voxel renderer turns existing building levels, nature, characters, effects and stepped ground into cubes, so new facility types can use the same `GB` building primitives without a separate mesh asset for each upgrade. The water surface and UI remain separate render layers. `src/render/voxel.js` owns the reusable exposed-face block geometry.

The whole game (code, Three.js, styles and fonts) is bundled into **one self-contained HTML file** that makes no network requests.

## Play

- **On this Mac:** open `dist/Sauna Empire.html` in a modern browser (double-click works, `file://` is fine).
- **On a phone (same Wi-Fi):**

  ```bash
  python3 -m http.server 8000 --bind 0.0.0.0 --directory dist
  ```

  Find the Mac's address with `ipconfig getifaddr en0`, then open `http://<that-address>:8000` on the phone. Use *Share › Add to Home Screen* (iOS) or *Install app* (Android) to play full screen with its own icon.

## Build

```bash
npm install            # once
node build.mjs         # minified build -> dist/Sauna Empire.html and dist/index.html
node build.mjs --dev   # unminified, faster
node build.mjs --watch # rebuild on every change in src/
```

`dist/` is git-ignored; rebuild it from `src/`.

## Developer shortcuts

- `?quick=forest`, `?quick=beach` or `?quick=harbour` skips the menus and starts a fresh test game on that kind of plot. **This replaces the current save.**
- `window.SaunaEmpire` in the console is the app (`.game`, `.rig`, `.world`, `.hud`).
- `window.advanceTime(ms)` (also `SaunaEmpire.advance(ms)`) is a test hook, as in the earlier version. It moves the clock ahead by that many real milliseconds and catches up. Up to three minutes plays as if you watched; more is caught up quietly and ends on the welcome-back card.
- Saves live in `localStorage` under `saunaEmpireV2`, settings under `saunaEmpireSettings`. They do not touch the old version's save.

Headless checks (Node, no browser):

| Command | What it does |
| --- | --- |
| `node tools/simtest.mjs` | Runs the simulation for some days and prints daily results (balance check). |
| `node tools/autoplay.mjs [forest\|beach\|harbour] [days] [seed]` | A robot player that builds, hires, upgrades and improves its gus. Reports errors. |
| `node tools/offertest.mjs` | Checks that every generated plot offer keeps its pre-placed buildings. |
| `node tools/visittest.mjs` | Guest visit lengths and locker use. |
| `node tools/tracetest.mjs` | Step-by-step traces of a few guests. |
| `node tools/fairness.mjs [days] [plots per kind]` | Difficulty and clarity check: plays the first days on many plots without building anything, then prints how each kind of plot and each starting setup fares and what the day summary suggested. |
| `node tools/awaytest.mjs [forest\|beach\|harbour]` | Real time and time away. Checks the wall clock, that time caught up while the game was closed gives the same results as watching, the one-week limit, that the money adds up, saving across a break, and old saves. |

Browser check (needs a build and Playwright, which resolves from the parent folder's `node_modules`):

| Command | What it does |
| --- | --- |
| `node tools/journey.mjs [chromium\|webkit\|all] [screenshot folder]` | Plays setup, the tutorial, every panel and tab, the gus editor and the menu in real browsers at phone (390×844, touch) and desktop (1440×900) size. Then it plays the rest of day 1 (moving the clock on with `window.advanceTime`) and a night with the game closed, ending on the welcome-back card. Fails on console errors, page errors and sideways scrolling. |

## How a session flows

Boot screen (tap to begin) → main menu → new game: pick a plot (forest, beach or harbour, each with randomised pre-placed buildings) → name your sauna → hire your first gus master → intro flight → play.

In play the screen stays calm: a small top bar (sauna name and clock, next goal, cash, rating) and a four-button dock (**Build**, **Gus**, **Team**, **Business**). Everything else sits behind those buttons.

## Time

The game runs in real time, as the brief asks: **1 game week = 24 real hours**. A game day lasts about 3 h 26 min and a game hour about 8½ minutes. There are no pause or speed buttons.

- **The clock** follows the wall clock. `state.clock` pins one game moment to one real moment, and the game is always at that moment plus the real time since. A shared clock on a server could later run a multiplayer world the same way.
- **Opening day** starts at 12:20 with the doors open and the first guests in the park. The first gus runs about 7 minutes in.
- **At night** the venue is closed for about 1½ hours of real time. A note above the dock says when the doors open.
- **Countdowns** (building work, the next gus) are shown in real minutes. The clock in the top bar shows game time.
- **While the game is closed** (or the phone sleeps, or the tab is hidden), the venue keeps running.
  - When you come back, the missing time is played by the same simulation, only quietly and in coarser steps (about 15 ms per game day on a laptop). It gives the same results as watching; `tools/awaytest.mjs` checks this.
  - A welcome-back card sums it up: guests, money, rating, reviews, gus sessions, finished buildings, goals and the advice from the last day. Gus reveals from that time come right after the card.
  - Gaps under three minutes are simply played out, as if you had watched.
  - Your team runs the place for about a week of game time (one real day). After that it closes up and waits for you: no guests, no income and no costs. The day you come back is played as usual.
- **The menu and setup backdrops** keep a quick clock, so their light moves.
- **Saves from before real time** carry on from the moment they were saved.

## Mobile-first design notes

- **CSS:** the base rules are for phones. `@media (min-width: 720px)` adds the desktop layout, and `(min-width: 720px) and (max-height: 500px)` handles phones on their side. Safe areas (`env(safe-area-inset-*)`) and the on-screen keyboard (`--kb`, from `visualViewport`) are respected.
- **Bottom sheets:** panels, cards and modals rise from the bottom on phones. Each has a grab handle and closes with a downward swipe. The dock floats above sheets like a tab bar. A modal's main button stays pinned to the bottom when its content has to scroll.
- **Camera:** the view is re-centred on the part of the screen that is not covered by UI (`camera.setViewOffset`), so opening a sheet never hides what you are looking at. The field of view widens on narrow screens. `CameraRig.fitDist()` frames the plot to fit whatever space is free.
- **Touch:**
  - Bigger tap tolerance for guests (screen-space picking).
  - Twelve-pixel drag threshold.
  - Pinch to zoom, twist to turn.
  - While you drag a building, the camera pans when it nears the edge.
  - New buildings appear at the free spot nearest the screen centre.
- **Small things:**
  - Short haptic taps on success.
  - Labels in the world stay inside the screen edges.
  - Review toasts are rate-limited (at most two on a phone).
  - iOS double-tap zoom and bounce scrolling are switched off.
  - A home-screen icon is generated at runtime.
  - Phones start on the lighter graphics setting.

## Source layout

```
src/core     events, random numbers, audio, helpers
src/data     buildings, gus recipes and materials, locations, people, player-facing text
src/sim      the game simulation (guests, gus sessions, reviews, money, saving)
src/world    plot generation, placement rules, walking paths
src/render   Three.js renderer, camera rig, models, terrain, people, effects
src/ui       DOM interface: screens, HUD, panels, modals, placement, tutorial
```

## Deliberate differences from the earlier brief (`../TEAM.md`)

These are open for the owner to decide on:

- **Look:** low-poly 3D in a SEED-inspired style, not coded pixel art.
- **Time away is capped:** the team keeps the venue open for about a week of game time (one real day) while the game is closed, then closes up until you are back. The brief only says that operation continues while the file is closed.
- **Character creation:** deferred. You hire your first gus master and can only choose their towel colour.
- **Copy:** player-facing text is in English.

## Active play and voxel verification

The world uses one fixed wall-clock rate. Construction continues while away. The building-work pill shows the next real-time countdown; selecting a project offers optional completion with game cash. There is no player speed control. `npm run test:voxel` verifies all building levels and a full accelerated simulation day. `npm run test:sim` runs clock, away-time and offer tests. See [playable status and remaining work](notes/voxel-playable-status.md) for observed browser checks and release gaps.

## Fine voxel art direction

Model-space voxel cells use a 0.125 m target. Curves, gable roofs and vegetation derive their resolution from their actual dimensions instead of stretching a fixed number of blocks. Exposed surfaces carry baked corner ambient occlusion, and unoccluded coplanar faces are greedily merged. The existing Nordic palette, daylight grading and shadows remain; high graphics quality adds restrained highlight bloom. Structural boards and walls remain authored cuboids rather than separate meshes for every solid cell. Terrain is a coarser scene surface and is not a 12.5 cm editable voxel world.

Tents, cedar barrels, plunge tubs and hot tubs now have authored silhouettes and level details. Indoor occupancy and queues are visible above busy facilities. `npm run art:gallery` builds a separate review page for every building level. `npm run test:progression` covers expansion, loans, two-venue recovery and the one-time campaign ending after every existing milestone has been reached.


## Model clarity and sauna interiors

The model gallery includes a Look inside toggle for sauna interiors. In the game, select a built sauna and choose Look inside, or focus it while zooming close. The exterior returns when zooming out. Interior seats use the actual occupants and level capacity. Pod Sauna, Mossy Boulders, Rest Deck, Ice Pool, Panorama Sauna and Juice Bar received a recognition pass. Panorama glazing is transparent and its room contains visible benches and a heater.

Run `npm run test:interior` for cutaway/capacity checks and `npm run test:design` for the geometry, render-capacity and save-recovery audit. See [design review](notes/design-review.md) for browser observations and remaining work.


## Rewarding upgrades and entrance contracts

Every upgradable family now has cumulative, building-specific exterior development. The gallery's **Compare upgrades** control shows levels 1-3 with the same scale and camera. Sauna interiors align with the fitted exterior door and keep an audited entrance lane clear. `npm run test:architecture` checks all 39 enclosed roof levels, the pod's vertical roof joints, and all 24 sauna entrance layouts.

The larger approved venue inventory remains tracked in [content coverage](notes/content-coverage.md): 13 building bases and 10 location families. Existing v2 placeable units and three location families cover only part of that scope.


## Develop beyond level 3

Select a sauna and choose **Develop**. Level 2 opens compatible extra-stove and ritual-station branches. Level 3 Tent, Pod and Cabin Saunas can add a second matching sauna with a covered link, actual seats and an independent gus schedule. The new room starts at level 1 and can be upgraded separately. Extra stoves visibly add chimneys and support demanding heat programmes; ritual stations reduce real material charges. Prices, construction times and running costs are shown before purchase.

Two development milestones give the player nearer targets between opening and empire expansion. `npm run test:development` checks purchases, construction, clear entrances, programme effects, material accounting, legal expansion, parallel sessions, saves and removal. See [development notes](notes/development.md) for supported types, effects and current limits. The gallery's **Development preview** menu compares basic architecture with purchased additions.


## Compact growth, crafted buildings and fixed time

Reception and Changing House now have a base plus three upgrades, with real side volumes and 20/30/40/50 physical lockers. Their maximum placement footprints are unchanged. Small growth strips are reserved by the existing placement and path validation; the first model does not reveal the final appearance. Optional second sauna rooms remain separate buildings and require their own validated clear land.

The catalogue includes an industrial Container Sauna with three levels, extra-stove and ritual branches, and a matching second room. The tent, juice bar, hammocks, fire and fabric pennants were rebuilt. The Barrel Sauna has no extra roof and gains real rear glazing. Timber/corten/zinc planters, a usable planter bench, privacy screens, wood stores, a robe rail and a usable free-water station are purchasable. Nearby native trees are hidden temporarily when looking inside a sauna, then restored.

Warm fixtures and annex links produce ground light and nearby surface illumination using a fixed eight-light budget. Each game week is a season, with winter dusk earlier than summer dusk. The gallery has an Evening light comparison control.

Build and upgrade cards show second-level countdowns. **Finish now** charges existing game cash for one project without advancing the world or other jobs. This is not a real-money payment integration. Online persistence, server-owned jobs and payment verification remain future work; see [the design assessment and online plan](notes/retention-and-online.md). Run `npm run test:craft` for growth bounds, fire size, lighting, seasonal dusk and rush lifecycle checks.

### Group visits

Business > Visits now offers one-off cold-water, recovery and ritual groups. Members are real simulated guests. Bonuses depend on the activities they completed and how they felt on departure. Accepted visits continue while away or visiting another venue; tickets, progress and ritual times survive saving. The latest result explains what went well or was missing. Select a named member to find them in the park or look inside their sauna.

Run `npm run test:groups` for the simulation and DOM interaction checks. `node tools/group-fixture.mjs` creates an optional local browser QA page after building. See [notes/group-visits.md](notes/group-visits.md) for the rules and current visual QA limitation.
