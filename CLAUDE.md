# Average Sunday: guide for AI agents

Read [docs/ROADMAP.md](docs/ROADMAP.md) first and work only on the current step.

## STATUS
Steps 1 and 2 of 6 (look and speed test) are done. Step 3, the scene: the finished corner is approved (Gate 2), the whole junction is built with people, traffic and sound and waits for the owner's look and listen (Gate 3). First place: the real Caltex junction, Kannur. Start with [docs/HANDOFF.md](docs/HANDOFF.md).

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
