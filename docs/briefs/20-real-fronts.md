# Brief 20: fronts that look like Kerala (28 December 2026)

**State, 28 December 2026:** built and joined. The outside judge gave our street 4 and the rival's 8: the fronts are varied now, but they stand on bare, open lots without trees.

Why: beside the rival's stills ([RIVAL-GAME.md](../RIVAL-GAME.md)) our people, roads and sky hold up, our buildings do not. Our pictures show the same white block with the same barred window on every side, blank brown ground floors, buildings far from the road and an empty footpath.

**Method:** a kit of modelled parts plus richer materials, like [malparit-bcn](https://github.com/orbitaloop/malparit-bcn) (MIT). Its files `facade-kit.ts`, `facade-ground.ts`, `facade-material.ts`, `facade-textures.ts` show how. Port ideas to our TSL materials and `Batch`; name it in CREDITS.md if code is reused.

## 1. Ground floors first (eye height, 0 to 4 m)
Every road-facing front within 100 m of the circle gets its own mix of bays, chosen by seed. No blank brown wall is left.
- Kinds: textile shop with cloth and dummies, provision store with sacks and hanging packets, fruit shop with bananas on strings, bakery with glass counter, medical shop, mobile shop, tailor, hardware with pipes and buckets, barber, tea shop, jewellery with glass, closed steel shutter with painted advert, stair door to the upper floor.
- Parts with real depth: raised plinth with two steps, folded steel shutter in its box, tin or tarpaulin awning on thin pipes, counter, tube light, meter box, hanging wires.
- Behind glass and in open bays: a room with depth. Work it out in the material (the ray against a box in `fRoom`) or use the shop room we have.

## 2. Upper floors: at least six types
Balcony with steel or pierced concrete railing; long shared corridor with doors; sliding aluminium windows in a band with sun shade; wooden shutters; blue or green glass front; closed-in balcony with tin sheet. Add laundry, plants, water pipe, air-conditioner boxes, dish aerial, cable bundles. Neighbours differ in type, height, colour and age.

## 3. Colour and age
Kerala paint: mint, sky blue, pink, yellow ochre, cream, brick red, violet trim. Two colours per building. Rain streaks under every ledge, black algae on parapets, damp foot, paint patches, moss. Never plain white.

## 4. Boards
Every open shop has one: flex print, painted tin, acrylic letters with light, small side board across the footpath. Malayalam and English. Real names only from the map data; the rest invented.

## 5. Things in front
Parked scooters in rows, crates, sacks, plastic chairs, water can, broom, handcart, A-board, gas cylinder. One instanced set. The walking line stays free: run the people check.

## Limits and check
- At most 12 more draw calls and 120,000 triangles at the circle, both measured. Riding stays at 98% of frames in time or better.
- Far buildings keep the look with less geometry; no popping in view.
- Six pictures at eye height with `tools/look-at.mjs`, set beside the last ones. An independent judge must find no two neighbouring fronts alike and call the street more real than before. Two rounds at most.

## The bus (vehicles lane)
The city bus is flat and plain beside the rival's: rounded corners, window bars, seats and driver's place seen through the windows, panel lines, lamps, mirrors, grab rail, destination board, painted name and stripes, mud, better tyres. Own design, invented bus name. At most 15,000 triangles near, the plain one far away.

## Real heights (new, 28 December 2026)
`src/world/buildings/measured.ts` holds roof heights measured in 2023 for 30 real buildings (Google Open Buildings 2.5D Temporal, open licence CC BY 4.0; made by `tools/buildings/heights.py`). Use them: in `shells.ts` the floors of a mapped building without `levels` become `Math.max(1, Math.round(height / 3.4))`, and walls end at the measured height within half a storey. Then look at everything that hangs on roofs and walls: hoardings, tanks, star lamps, signs. Credit it in CREDITS.md.
