# Brief 15: real shop names (Gate 5, side lane, Sol)

**Goal.** Somebody from Kannur reads the signs and knows the street. Names come from `data/osm-caltex.json` only, on the building where the map puts them. Read [CONVENTIONS](../CONVENTIONS.md), [MAP-DATA](../MAP-DATA.md), [LOOK](../LOOK.md) and look at `refs/photos/c07.jpg`, `c24.jpg`.

**Your files:** `src/world/buildings/`, `src/world/street/signs.ts`, the sign parts of `src/world/street/cornerBuilding.ts`, `tools/buildings/`, `tools/fetch_assets.py` (font only). Nothing else; tell me the credits row for the font in your final message.

**Build**
1. `src/world/buildings/names.ts`: one table. Each row: OSM id, the text exactly as in the map (`name`, or `name:en`, plus `name:ml` where the map has it), a plain line for what it is ("Bakery", from the map's own tag), the wall it hangs on. All named shops, banks, food places, offices, fuel stations and named buildings within
   130 m that have a wall in the game: Sheen Bakery, Golden Dish, Milma, Lakshmi Medical Supplies, Indian Coffee House, State Bank of India, Federal Bank ATM, Bharat Petroleum, Indian Oil, Caltex Tower, Khadi Grama Saubhagya, Civil Station, PWD, KSEB and the rest. Work out the wall from the point: nearest road-facing wall, map buildings before invented ones.
   If the nearest wall is more than 15 m away, leave it out and list it.
2. **Signs that look painted by hand**, each its own: board or wall lettering, two or three colours, real Kerala proportions (long, low, over the shutter; small line below), sun-faded, a little uneven, dirt with a cause. Never a logo, a brand's lettering or its colour scheme. Good lettering: check spacing and margins, no stretched text.
3. **Malayalam** only where the map has it, copied exactly, in a bundled open font (OFL, for example Manjari or Noto Sans Malayalam, loaded before the signs are drawn), because broken letters fail the look. Never translate or invent Malayalam.
4. A shop with a real name looks open, clean and cared for: lit, shutter up. Never on a half-built, dirty or closed front, and never beside an invented slogan. No names on the prison, the police or a private home.
5. All other fronts keep invented names, at least 14 different ones, none that repeats within sight, none that is a real business in the map.
6. Cheap: all signs in one or two shared pictures (atlas), at most 3 more draw calls than now.

**Done when** `node tools/buildings/check.mjs` passes with these added: every real name is found letter for letter in the map data; each hangs within 15 m of its map point, faces a road, is not behind a pole, tree or other wall from eye height 8 m in front, and overlaps nothing; no invented name equals a real one. `npx tsc --noEmit`.
Take pictures with `node tools/look-shot.mjs` (one at a time; another lane also uses the graphics chip) of at least six real signs from the street and look at them yourself. Save them as `captures/names/*.png`.
**Rules.** Checks finish in about a minute: split them into independent parts that run side by side (never two on the graphics chip), and still run every one. Commit on your branch in small steps. No push, no merge. **Final message, under 20 lines:** table (name, wall, distance), names left out and why, check output, weakest sign.
