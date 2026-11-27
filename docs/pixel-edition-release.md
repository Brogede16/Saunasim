# Steamfolk pixel edition — 6 September 2026

## Delivered

Private play page: https://steamfolk-sauna-sim.madsbh.chatgpt.site (owner account required).

The root Vite entry now opens the fuller Empire simulation in a new canvas pixel-art and DOM interface. The original React/Phaser Canal implementation remains available at `canal.html`, with the same save database. The Empire save key is unchanged and existing version-3 saves migrate their new settings.

The new screen starts at the owned sauna. It offers five mobile navigation tabs, three secondary management shortcuts, accessible building buttons as an alternative to canvas taps, a first-play guide, visible milestones, daily results, time speeds, a pause switch and a Keep running switch. Native pixel art covers every room type, level accents, forest borders, a bathing jetty, water, steam and visitor movement. Building purchases and upgrades update this world immediately. This is an authored compact tile layout; it does not claim to complete the larger project's building-family and location-composition asset contracts.

The game retains all 48 markets, room building/upgrading/repairing, program composition and scheduling, hiring/training, pricing, membership, merchandise, marketing, reviews, accounts, loans, events, campaign victory and bankruptcy. One completed day settles cash; active play shows today's guest count. Saves can be exported and imported from Game.

## Simulation corrections and pacing

Previously a minimum departure of one person in every five-minute interval could erase every small arriving group immediately. Departures now accumulate fractionally using a 75-minute mean stay. This makes occupancy and visible guests credible without inventing visitors.

At normal speed, an operating day is 156 steps of 850 ms (132.6 seconds). Keep running crosses the day boundary. Manual mode still pauses there. An operating loss, negative cash or an open location's condition below 35 pauses automatic operation. Decision events block the simulation until resolved. Management screens refresh at settlement without repeatedly replacing forms during editing.

Away earnings are a conservative financial estimate, not an offline guest/history simulation. Each real hour pays 35% of the mean net profit from the five most recent days at eligible open venues, capped at eight hours. A paused, bankrupt, victorious or decision-blocked game does not accrue. A venue without its core rooms or an active Host cannot earn. Negative net results remain losses. Intervals are consumed once, backward clocks produce no earnings, and a loaded game starts paused. Away income does not grant fabricated XP or visitors.

## Balance evidence

Five seeded ten-day runs per price, same starter configuration, no new facilities:

| Entry price | Mean operating profit | Mean visitors | Final rating |
| --- | ---: | ---: | ---: |
| 70 kr. | 71,970 kr. | 1,366 | 3.95 |
| 110 kr. | 110,117 kr. | 1,232 | 3.92 |
| 145 kr. | 131,137 kr. | 1,070 | 3.90 |
| 190 kr. | 141,985 kr. | 861 | 3.79 |
| 240 kr. | 116,464 kr. | 584 | 3.70 |
| 320 kr. | 72,528 kr. | 295 | 3.61 |

Moderate premium prices exchange attendance and reputation for margin. Overpricing does not dominate. The starter price is viable and the initial 52,000 kr. supports several early improvements. Thirty-day regression scenarios also retain the intended ordering: poor staffing loses money, standard operation profits, and managed operation improves operating profit and reputation. The tests protect these broad outcomes; they do not assert that every late-game strategy is optimally balanced.

Reproduce with `node scripts/check-pixel-balance.mjs` and `pnpm test`.

## Verification

- 112 original Vitest checks plus 30 Empire system/scenario checks.
- `pnpm build` and the bundle budget check. The pixel game code is approximately 101 kB before gzip and requires no downloaded art or fonts. The legacy Phaser chunk is loaded only by the Canal entry.
- Chromium and WebKit browser journeys at 320, 390, 430 and 1440 px: start, onboarding, occupancy, pause, tap-to-upgrade, construction, custom ritual, scheduling, hiring, all navigation, regional maps, automatic day settlement, JSON validation and reload persistence.
- Separate unchanged-Canal browser flow, with its stale Built-card locator corrected.
- The standard develop-web-game client and visual screenshot inspection.

Browser evidence is generated under `output/pixel-qa/`. WebKit is desktop-hosted mobile emulation; a physical iPhone and prolonged real-device battery usage have not been tested. No App Store package or cloud save service is included. Device/origin save stores remain separate; export/import moves a save.
