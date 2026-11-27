# Voxel playable milestone

The working game is v2, not the separate two-minute sauna demo. Build with `npm ci && npm run build`. The standalone result is `dist/Sauna Empire.html`.

## Verified

- Set up a beach venue, name it, choose a master and enter play.
- Place a barrel sauna: construction cost deducted and first-building goal rewarded.
- Hire a host: fee paid and team goal rewarded.
- Edit and save a named gus programme.
- Inspect business, entry prices, hours, guest feedback and daily costs.
- Reload and continue the same venue with its buildings, staff and programme.
- Run the park to day 2 at the optional foreground speed: 46 first-day guests, 12 reviews and settled costs in the observed session. Those are session observations, not balance targets.
- Normal, 20x and 60x speed selectable in the top-right HUD. Acceleration runs only while visible and outside modal cards; offline time keeps the original clock rate. Reload starts at 1x.
- Geometry tests cover 71 building levels, block-face normals, finite coordinates, character parts, a complete 60x day and state serialization.
- Existing away-time checks and 180 generated offers pass.

## Still required before calling the game finished

- Art direction pass on every facility and upgrade. Generic voxel primitives are a starting point, not finished asset work.
- More varied and clearly readable guests, hair and staff accessories.
- Consistent terrain, paths, water and building foundations. The terrain currently uses stepped visual heights while navigation follows the existing site surface.
- Browser interaction checks on Safari and real phones, including touch placement, save recovery and performance.
- Full campaign balance and natural playthrough from the first venue to all milestones. Expansion and the completion state are covered by deterministic checks; a complete campaign played through the UI remains to be tested.
- Sound, Danish text and final onboarding review.

The scripted Chromium journey could not launch in the host sandbox. The visible in-app browser was used for the interaction checks above. This is not a completed cross-browser regression run.

## Fine voxel and progression pass

- Physical detail target: 0.125 m on curved model primitives, roofs and foliage, with baked voxel corner AO and coplanar face merging. Authored boards and wall panels remain cuboids. Terrain retains its own larger surface grid.
- Authored cedar barrel staves and bands, fine stepped canvas roof, open plunge tub and hot tub, level-specific details and foundation footings.
- Small occupancy and queue labels expose activity inside opaque buildings.
- High-quality graphics add a restrained HDR highlight bloom before tone mapping. Low quality keeps the simpler pass.
- Displayed construction, gus and opening waits account for the active speed.
- Thirty-day robot sessions passed for forest, beach and harbour, respectively 4,004, 4,153 and 4,647 lifetime guests; zero reported simulation errors. These are recorded runs, not guaranteed balance targets.
- Expansion is enforced in the simulation as well as the interface. Loan amounts are validated. All existing milestones now lead to a one-time campaign completion card, followed by continued play.
- Safari reached the menu, site selection and naming screens. Full Safari gameplay and actual iPhone testing remain open.
- Structured evidence: `qa/voxel-progress-report.json`.
