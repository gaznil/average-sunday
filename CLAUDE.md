# Average Sunday: guide for AI agents

Read [docs/ROADMAP.md](docs/ROADMAP.md) first and work only on the current step.

## STATUS
Steps 1 to 4 of 6 (look, speed test, scene, one ride) are done and approved by the owner. Step 5 (online, premium sound, real shop names) works locally but was not approved: quality too weak, must not go live. The quality batch against the owner's reference videos ([brief 16](docs/briefs/16-quality-ride.md)) is built on the branch `quality-ride` and waits for the owner's ride and verdict. After that: every element as real as it can be, scooter first (docs/IDEAS.md). First place: the real Caltex junction, Kannur. Start with [docs/HANDOFF.md](docs/HANDOFF.md).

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
Owner's verdict on the ride, realism batch, then live. The owner's ideas wait in [docs/IDEAS.md](docs/IDEAS.md).
