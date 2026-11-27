# Steamfolk · pixel edition

This directory contains the playable pixel edition that now opens at the repository root. Run `pnpm dev` from the root, or open `steamfolk.html` directly for a portable, self-contained game. The old `sauna-empire-no-sprites-rc.html` filename is still generated as a compatibility alias.

Use **Open the doors** for the short introduction. Your three-person team runs a prepared sauna automatically. **Keep running** continues between days; **Take a break** pauses. Tap buildings or use Your facilities to improve the venue. Build, Gus, Team and Empire hold the main management actions; Guests & prices, Guest book and Accounts are on the sauna screen. The Game menu contains sound, reduced motion and save import/export.

The campaign retains 48 destinations, eight-location victory, staff, custom rituals and their schedules, construction, maintenance, memberships, merchandise, marketing, loans, reviews and events. See [the release record](../docs/pixel-edition-release.md) for precise implementation and balance boundaries.

```sh
pnpm test
pnpm build
pnpm check:bundle
pnpm build:standalone
# With the root dev server running:
pnpm test:pixel
QA_ENGINE=webkit pnpm test:pixel
node scripts/check-pixel-balance.mjs
```

For a standalone server on port 5188, `node empire-rebuild/browser-qa.mjs` is a compatibility wrapper around the current browser journeys. `QA_URL` can select another running instance.

`core.js` owns simulation and save migration. `ui.js` renders the management interface. `pixel-scene.js` renders native canvas pixel art. `pixel.css` provides the final phone/desktop theme over retained base components. `entry.js` is the Vite entry; `build.mjs` bundles the same implementation into portable HTML. Old tracked `qa/` images document the previous visual build; current evidence goes to `output/pixel-qa/`.
