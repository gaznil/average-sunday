# Average Sunday: guide for AI agents

**First read [docs/OWNER-NOTES.md](docs/OWNER-NOTES.md), the owner's exact words, all of it.** Then [docs/BLUEPRINT.md](docs/BLUEPRINT.md): who owns what, the decisions (D1 to D53), keys, limits, and the order of building; no feature is built before its nine questions are answered. [docs/ROADMAP.md](docs/ROADMAP.md) has the history.

## STATUS
**Live since 29 December 2026:** https://averagesunday.gaznil.com (branch `realism-1`, pull request 2 not merged to `main`: that needs the owner's yes). Steps 1 to 5 of 6 are built; step 6 (live) still needs a test on a real phone and a key for voice chat. A new deploy needs a new yes. First place: the real Caltex junction, Kannur ([how it looks today](docs/CALTEX-TODAY.md)). Start with [docs/HANDOFF.md](docs/HANDOFF.md), its first section is the live state.

## WHAT THIS IS
A browser life game set in a small part of Kannur, Kerala. See [docs/VISION.md](docs/VISION.md).

## WHERE THINGS LIVE
`docs/` decisions, plan and builder briefs. `data/` map data. `refs/` own or openly licensed photos. `CREDITS.md` asset licences.

## RULES
- Quality before size. Finish one place before starting another.
- Follow [docs/WORKFLOW.md](docs/WORKFLOW.md) (who builds what) and [docs/LOOK.md](docs/LOOK.md) (visual checklist).
- Follow [docs/TECH-DECISIONS.md](docs/TECH-DECISIONS.md); change a decision there before changing the code.
- Run the current step's check before calling it done. At most two fix rounds per problem, then change the approach.
- Two agents never edit the same files.
- This repo is public: no keys, private paths, client names or personal details.
- Deploying needs the owner's yes. Pushing to GitHub is part of the work ([docs/WORKFLOW.md](docs/WORKFLOW.md), "GitHub").

## GOTCHAS
- The target laptop has Intel Iris Xe graphics. Measure there.
- Terrain3D and godot_voxel are Godot-only.

## QUEUE
The order is section 8 of the [blueprint](docs/BLUEPRINT.md) (brief 29, done). First [brief 28](docs/briefs/28-start-menu.md), the start menu, in the design of [brief 31](docs/briefs/31-interface-and-what-every-game-has.md) (his pictures for all screens), then [brief 30](docs/briefs/30-carol-band.md), the carol band's songs and dance and music while driving. [Brief 40](docs/briefs/40-fast-and-real.md) and part A of [brief 36](docs/briefs/36-solid-and-alive.md) are live since the night of 29 December; his remarks on that release come first: [brief 41](docs/briefs/41-after-the-iphone.md). Beside it, each by an agent of its own: Christmas on the Police Maidan ([brief 35](docs/briefs/35-police-maidan.md)) and new people with ready-made tools ([brief 33](docs/briefs/33-ready-made-tools.md)). Phone, photos, shops, jobs: [brief 34](docs/briefs/34-a-life-in-town.md). [Brief 26](docs/briefs/26-play-together.md) is live; only the owner's remarks on the spoken lines are open. Then [brief 25](docs/briefs/25-the-court.md): the court of agents, its first order is the phone screens. Then [brief 27](docs/briefs/27-the-living-town.md), the living town, one batch at a time. Then:
The lanes at the top of HANDOFF and the rest of [brief 21](docs/briefs/21-owner-feedback.md), then [brief 22](docs/briefs/22-entrance.md) (loading screen, entrance, player dashboard). The owner's ideas wait in [docs/IDEAS.md](docs/IDEAS.md).
