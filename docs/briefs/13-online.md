# Brief 13: online (Gate 5, main lane, Astra)

**Goal.** Two browsers open the junction, see each other walk and ride, hear each other's steps, engine and voice, and can mute, block and report. If anything online fails, the
game plays on alone and never shows an error wall. Read [CONVENTIONS](../CONVENTIONS.md) and [TECH-DECISIONS](../TECH-DECISIONS.md) first.

**Your files:** `server/`, `src/online/`, `src/core/`, `tools/online/`, `wrangler.jsonc`, `tsconfig.json`. Not `src/audio/` (another lane works there; its hooks are ready: `moving`, `walking`, `cue`,
`Audio.voice`), not `src/world/buildings/`, not `package.json` (wrangler 4.177.0 and the worker types are installed). Read Cloudflare's current docs before using an API.

**Server** (Worker plus one Durable Object class `Room`, SQLite, hibernation WebSockets; `npx wrangler dev` only, never deploy, never log in)
- `/online` upgrades to a WebSocket. Rooms `caltex-1` to `caltex-8`, 16 people each; a full room passes you to the next. Everything else is the built game (static assets).
- It relays, it does not simulate. Clients send their state 8 times a second while something changes, nothing while still, a keep-alive every 20 s. The room sends one bundle per 100 ms, only when something changed.
  The free plan gives 2 million incoming messages and about 28 room-hours a day: spend neither while people stand still.
- Check every message: size, type, finite numbers, inside the map, possible speed, rate per connection. Bad input is dropped, repeated bad input closes the connection. Allow only our own origins and localhost.
- Names are given by the server from a fixed friendly list ("Mango 27"). No typed text anywhere, so nothing to moderate.
- The three free scooters are shared: the room says who has which one and where the free ones stand. Asking for a taken one is refused softly ("Somebody just took it"). Somebody who leaves or loses the line gives it back.
- **Block** works both ways and on the server: neither sees nor hears the other again, also after reconnecting. **Report** needs a reason from a fixed list, blocks too, and is kept in SQLite for 30 days without any raw IP address.
  Three different people reporting one device within an hour remove it for 24 hours. A device is a random token in localStorage, never shown to others: others get a public id for it.
- **Voice** goes directly between browsers (WebRTC audio); the room only passes the offers, and only between people who have not blocked each other. A direct line would show strangers each other's IP address, so the server sends the
  connection settings: on localhost a plain direct line; anywhere else only relay (`iceTransportPolicy:'relay'`) with short-lived Cloudflare TURN credentials from the secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN`.
  Without those secrets voice is off there and the button says so.

**Client** (`src/online/`)
- Connect after the scene is ready, never before. Reconnect with growing, uneven pauses. `?online=0` stays alone.
- Others are drawn about 150 ms in the past, smoothly between two states, with the same body and movement code as the player (`body.ts`, make it reusable): walk, run, getting on and off, riding, helmet, lean. At least four clearly different looks from the
  models we already load. No new download over 1 MB. At most 8 full bodies at once, the nearest ones. Traffic and people mind them as they mind the player; players walk through each other softly.
- A small name over the head within 15 m, with a mark while they speak.
- Voice is off until the person turns it on (button and V key); the browser's own question follows. Others are heard from where they stand, up to 26 m. Connect only the 6 nearest within 30 m, drop beyond 36 m.
- One round button beside the sound button, same style as `prompt.ts`: opens a small panel with who is here, each with Mute, Block and Report; my microphone; "Play alone". 44 px targets, keyboard, `aria-label`, focus ring, no layout under the sound button.
  Plain words: "2 people here", "Playing alone".
- `window.__SUNDAY__.online`: `{state, id, room, others:[{id,name,x,z,phase,speaking}], voice}` for the tests.

**Done when** `node tools/online/check.mjs` passes: it builds, starts `wrangler dev` on 127.0.0.1:5195, and with real key presses in two hidden browsers (Chrome's fake microphone) proves: each sees the other walk and ride to within 0.5 m once standing still; one
scooter cannot be taken twice; voice arrives louder than silence and falls with distance; mute, block (both ways, after a reload too) and report work; three reports remove a device; junk messages do not hurt the room; the server killed in
the middle means the game plays on and says "Playing alone", and it reconnects when the server returns; `?online=0` opens no connection. Also `npx tsc --noEmit` and `node tools/playtest.mjs ride1`. Drawing two games at once is slow on this chip: give both a small window.

**Rules.** Checks finish in about a minute: split them into independent parts that run side by side (never two on the graphics chip), and still run every one. Commit on your branch in small steps. No push, no merge, no deploy. At most two fix rounds per problem, then another approach.
**Final message, under 25 lines:** what works, check output, message and draw-call cost per other player, what you are least happy with.
