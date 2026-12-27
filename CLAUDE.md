# Average Sunday: guide for AI agents

Read [docs/ROADMAP.md](docs/ROADMAP.md) first and work only on the current step.

## STATUS
Steps 1 to 3 of 6 (look, speed test, scene) are done. Step 4, one ride ([brief 12](docs/briefs/12-ride.md)), is built and waits for the owner's yes. After it: a short workflow check ([roadmap](docs/ROADMAP.md)), then step 5, online. First place: the real Caltex junction, Kannur. Start with [docs/HANDOFF.md](docs/HANDOFF.md).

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
- Deploying needs the owner's yes.

## GOTCHAS
- The target laptop has Intel Iris Xe graphics. Measure there.
- Terrain3D and godot_voxel are Godot-only.

## QUEUE
Look, speed test, scene, ride, online, live.
