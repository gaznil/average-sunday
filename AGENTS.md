# Average Sunday: guide for AI agents

First read [docs/OWNER-NOTES.md](docs/OWNER-NOTES.md), the owner's exact words, all of it. Then read [CLAUDE.md](CLAUDE.md) (rules) and [docs/HANDOFF.md](docs/HANDOFF.md) (live state, next step, checks, how to restart jobs). Then work only on the current step in [docs/ROADMAP.md](docs/ROADMAP.md).
These three files are enough to take over as lead, whichever agent you are.

## STATUS
The state is in [CLAUDE.md](CLAUDE.md) under STATUS and in [docs/HANDOFF.md](docs/HANDOFF.md).

## WHAT THIS IS
A browser life game set in a small part of Kannur, Kerala. See [docs/VISION.md](docs/VISION.md).

## WHERE THINGS LIVE
`docs/` decisions and plan. `refs/` own or openly licensed photos. `CREDITS.md` asset licences.

## RULES
- Quality before size. Finish one place before starting another.
- Follow [docs/TECH-DECISIONS.md](docs/TECH-DECISIONS.md); change a decision there before changing the code.
- Run the current step's check before calling it done. At most two fix rounds per problem, then change the approach.
- Two agents never edit the same files.
- This repo is public: no keys, private paths, client names or personal details.
- Deploying needs the owner's yes.

## GOTCHAS
- The target laptop has Intel Iris Xe graphics. Measure there.
- Terrain3D and godot_voxel are Godot-only.

## QUEUE
See [docs/ROADMAP.md](docs/ROADMAP.md).
