# Playable building development

The owner requested stronger visible growth and functional branches beyond the three cosmetic architecture levels. This pass adds optional permanent developments to the current v2 sauna units.

## Branches

- Extra wood stove: level 2, 9,000 kr, 35 game minutes, +90 kr daily upkeep. An additional stove is placed in a safe interior position and a physical additional chimney emits smoke. Progressive Rounds, Rhythmic Pulses and High-Heat Finale receive up to 10 additional venue-fit points. Other heat types receive no score boost. Master skill is unchanged. Available for Tent, Barrel, Cabin, Floating, Panorama and Arena.
- Ritual station: level 2, 6,500 kr, 25 game minutes, +20 kr daily upkeep. A sheltered exterior preparation cabinet and interior shelves are added. Gus material charges are multiplied by 0.8 and rounded to whole kr. Classic Ritual and Show Journey gain up to 5 venue-fit points. Available for all eight sauna types. Frequent sessions with expensive materials benefit most.
- Second sauna and covered link: level 3, 125% of the unit's base construction price, 70 game minutes. Available for Tent, Pod and Cabin. A complete matching level-1 sauna is validated and built on clear land to the left or right. It has its own real facility, seats, gus schedule, running costs and upgrades. Two masters can run overlapping programmes in the two rooms. The covered walkway is rendered between the actual buildings. The new room can be upgraded separately.

## Player loop

The Develop menu shows current and developed previews, actual effects, purchase price, running costs and level requirements. A direct button starts the next architectural level, so the first-time player is not stranded among locked module cards. Two new campaign milestones reward the first completed specialisation and first completed second room. Additional space, lockers, audience and staffing still matter; these developments do not guarantee profit.

## Data and lifecycle

Building modules and pending installations are optional save fields, so earlier saves keep loading. Paid modules activate on construction completion and do not increment the building beyond level 3. Duplicate purchases and invalid inputs are rejected without charges. Installed modules enter daily upkeep, material accounting, resale and venue valuation. An annex reserves a normal building footprint and must have a reachable entry before payment. An unsuccessful annex attempt leaves cash and buildings unchanged. Removing or moving an annex detaches it; moving an attached original is refused until the annex is detached. Removing the original leaves the annex as a standalone sauna. Its own cost basis prevents refund/valuation double-counting.

## Verification

- Development tests cover 16 developed level-2/3 interiors, exact real stove counts, physical extra chimneys, clear entry lanes, level/funding/duplicate gates, construction activation, in-progress saves, targeted programme fit, material savings, blocked-site rollback, actual parallel-room scheduling, save recovery and removal cleanup.
- Existing voxel, interior, architecture, progression, clock/offline and design-audit checks were rerun alongside the production build.
- In-app browser: prior player save resumed; the new milestone appeared. Develop opened for Barrel and Tent with correct previews, unavailable controls, prices, effect text and annex option. The final runtime check reported no console warnings or errors. Purchasing and economic settlement are verified in the deterministic simulation test; the browser inspection did not spend the player's money.

## Remaining scope

The first branch set targets saunas. It does not implement every building-specific module in the larger 13-base / 10-location approved inventory. The new supported venues are visible free-placement sauna units, not a completed implementation of all historical venue bases. Capacities, pricing and long-term player retention still require sustained playtesting. The secondary room starts at level 1 in the development preview and can continue its own architectural progression.


## Compact-growth follow-up

Container Sauna now supports extraHeater, ritualStation and a separately built matching saunaAnnex. There are nine sauna families. Locked module cards conceal future models until their required level; the journey card no longer reveals the whole final compound. Reception and Changing House support four architectural levels, while sauna units retain their three architectural levels plus optional modules. Existing footprints remain the maximum reserved areas, with compact visible base rooms. Rush completion uses the normal module/building completion path and never invents an architectural level for a module. See retention-and-online.md for fixed time, job pricing and the required future server boundary.
