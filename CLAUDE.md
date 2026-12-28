# Average Sunday: guide for AI agents

Read [docs/ROADMAP.md](docs/ROADMAP.md) first and work only on the current step.

## STATUS
Steps 1 to 4 of 6 (look, speed test, scene, one ride) are done and approved. Step 5 (online, premium sound, real shop names) works locally and must not go live yet. The quality batch for the ride is approved (27 December 2026). Now: realism batch 1, [brief 17](docs/briefs/17-realism-1.md), scooter first. First place: the real Caltex junction, Kannur ([how it looks today](docs/CALTEX-TODAY.md)). The night build of 28 December is joined on `realism-1`, not live. Start with [docs/HANDOFF.md](docs/HANDOFF.md), its first section is the live state.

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
Realism batches 1 and 2, then live. The owner's ideas wait in [docs/IDEAS.md](docs/IDEAS.md).
