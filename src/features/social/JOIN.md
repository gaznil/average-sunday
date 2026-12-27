# Lane 5

The feature loads automatically. Use `?off=social` to omit it. Before enabling vehicle loans, the joining lead adds one line in `src/world/traffic/drive.ts`, first inside `step`'s `for (const a of all)` loop. It keeps other traffic aware of the vehicle while the player steers it with `ride.drive`.

```ts
if ('borrowed' in a) continue;
```

Add this line to `docs/CONVENTIONS.md` under State for tests.

> Social events on game.events are bump (bump, block, close, horn), talk (talk, tea, bye), shove (shove), and take (take, return). Detail contains id, playerId, action, x, y, z, playerX, playerZ, optional vehicleId and optional text.

The crossing group's youngest member is marked as a child. Conversations expire after 12 seconds. Loans brake automatically after 45 seconds and rejoin the closest clear route sample. A returned vehicle can shift position when it rejoins. The seated traffic model represents the person now driving. The pursuing driver uses a spare crowd rig. Online delivery belongs to the networking lane.

Run `npx.cmd tsc --noEmit`, `node tools/people/check.mjs` and `node tools/people/social-browser.mjs`. Before the traffic change, pass `--preview-join` to the browser test to insert the line in the browser response only. The pictures are `captures/social.jpg` and `captures/social-car.jpg`.
