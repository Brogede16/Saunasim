# Voxel design and interaction pass

## Delivered

- Shared muted cedar, stone, linen and dark metal materials, finer facade boards and joinery.
- More detailed guests, trees, surface-aligned paths and landscape props. Model cells target 0.125 m; terrain remains a coarser render surface.
- Rebuilt Pod Sauna levels as cedar capsules with curved roofs, visible entries, framed windows, steps and chimneys.
- Mossy Boulders use clustered weathered stone volumes with small moss patches rather than green caps or stacked slabs.
- Rest Deck levels use supported reclining loungers, cushions, headrests, towels and an open pergola at level 3.
- Ice Pool is an open stone basin with visible water, ice, entry ladder and temperature plaque.
- Panorama Sauna has hollow exterior walls, genuinely transparent glazing, open benches and a visible heater. Removed facade slats accidentally extending above its roof.
- Juice Bar has a readable sign, service counter, blender, juice containers, cups, fruit and outdoor seating.
- Close camera focus reveals a sauna interior. Look inside focuses the camera; zooming out restores the exterior. The two walls nearest the camera disappear as the view rotates.
- Interior seating is populated from actual facility occupants, with capacity taken from each building level. A performing master is rendered during a running gus session.
- Improved HUD labels, keyboard focus and panel/modal interaction. Gus drafts are protected when closing or switching panels, including opening the building catalogue.
- Malformed save data no longer produces an unusable Continue action. Valid older saves without the wall clock remain accepted.

## Verification

- Production bundle and separate model gallery build successfully.
- Voxel tests: all 71 building levels, character geometry, accelerated day settlement and save round trip pass.
- Interior tests: 24 sauna levels, exact seat counts, finite geometry and positions, four independently removable walls, distance/focus/construction gates and threshold hysteresis pass.
- Design audit: 81 checks pass, 180-person capacity handled without overflow errors. Only tree canopy overhang warnings remain.
- Progression: expansion requirements, loan checks, multiple venues, save recovery and one-time campaign completion pass.
- Simulation: wall-clock/offline tests pass; no missing required buildings across 180 generated offers.
- In-app browser: reviewed Mossy Boulders, Pod levels 1 and 3, Rest Deck level 1, Ice Pool level 1, Panorama level 1 and Juice Bar level 1. Corrected floating lounger headrests and raised panorama slats after screenshot inspection.
- Existing player save resumed successfully. Barrel Sauna Look inside showed a real occupied seat. Zoom out restored its exterior. Adjusted focus distance and checked that the entire room fits in the narrow viewport.
- Gus programme edit: opening Build with an unsaved name prompted for discard; Cancel retained the draft. Restoring the original name allowed Back without changing the saved programme.
- Browser console contained no warnings or errors during the final main-game check.

## Remaining release work

Interiors currently share a timber room kit sized to each catalogue footprint. Barrel, tent, pod and arena interiors still need distinctive architectural shells and larger-room seating layouts. Transparent glazing in the exterior model shows authored furniture; live occupants are revealed in the close cutaway view. The gallery previews models without simulated guests. This pass does not establish full-game completion or performance certification across mobile devices and browsers.


## Roof, entrance and upgrade follow-up

Pod roof strips now join vertically as well as horizontally. A geometric coverage audit checks every enclosed main roof, and additional lateral rays specifically detect the old pod-riser holes. Facade slats no longer protrude through Reception or Changing House roofs. Floating Sauna level 3 now has genuine glazing in a hollow facade rather than a dark patch on a solid block. Panorama level 3 has glazed openings through the roof.

Each sauna interior consumes the same fitted exterior architecture metadata as its model. Its entrance opening, mat and clear approach lane follow the actual visible door. Heaters, guards, buckets and benches are checked against that lane at all 24 levels. The arena has four bench tiers. Wall lighting disappears with its matching cutaway wall.

All 21 upgradable families received cumulative building-specific additions. Common fitting across levels prevents adding a planter or porch from shrinking the core building on upgrade. The gallery can compare all three tiers at a common scale and angle, toggle their interiors together. Read content-coverage.md for the larger approved inventory and remaining venue/location gaps.

Playwright's standalone Chromium launch is blocked by this Mac's sandbox (Mach port registration). The existing in-app browser is the visual QA fallback. This limitation does not affect the Node geometry checks.
