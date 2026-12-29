# 39 · Caltex from above

**First clear the bus yard and the two office compounds.** Then fix the width of the road out to the Maidan. Keep the circle centre, the corner shop front and the curve of the terminal.

## Scale and what was compared

Within 150 m of (0,0), x east, z south. S049 means satellite second 049. North up, 1918×886. Measure from the centre of the green disk. Divide bar metres by pixels between tick centres. S049 gives 20/160 = 0.125 m/px, S088 20/87 = 0.230 and S069 50/168 = 0.298. Wait for zoom to settle. The same roofs barely move between S049 and S050 while the bar changes.

[OSM](https://www.openstreetmap.org/copyright) way 26475380 is about 35 m across **between road centres**, roughly 280 ±20 px in S049. The kerb is only about 160–165 px across. The mapped pump roof 1130886714 spans about 16×12 m, roughly 120×96 px or 0.133–0.125 m/px. Allow about 7% on short spans. Three checks using rounded layout centres and the bars, offsets from the disk in pixels, east then south.

| Frame and point | Expected | Seen by eye | Miss |
|---|---|---|---|
| S049 pump (44,-8) | 352,-64 | 359,-71 | 10 px / 1.2 m |
| S088 dark roof (81,-74) | 352,-322 | 354,-325 | 4 px / 0.8 m |
| S069 cinema (4,144) | 13,484 | 16,473 | 11 px / 3.4 m |

I ran [parseMap](../../src/world/map/parse.ts) on the game extract, then checked [the built surfaces](../../src/world/street/geo.ts) at 0.25 m intervals. 31 road ways including links, 52 mapped shells, 108 added plots. **I1** means the first entry of [infill.ts](../../src/world/buildings/infill.ts), counting from 1. Keep indices stable when changing plots. Their order sets IDs used by shops and boards. The street replaces two shells, 532550301 and 1130886714. [Caltex today](../CALTEX-TODAY.md) predates the open pumps, working signals, block paving, cinema front and terminal.

Sizes in metres, width × depth, turn clockwise from east along width. Crown sizes are diameters. Unmarked turns are near 0° or unresolved. H clear, M approximate, L check on foot. Allow ±2–4 m in clear view, ±5–10 m under canopy. Notice 3 changes the view or route, 2 visible walking past, 1 close detail. Rows group adjoining roofs. Colours are daylight estimates.

## Wrong in the game

| Thing | Game (x,z) and size | Place and size to aim for | Frame | Sure | Notice |
|---|---|---|---|---|---|
| Maidan road | At (-80,-48) two 3.5 strips, 5.75 between asphalt edges, including paths | About 6–7 each side of a 0.6–1 divider. Keep paths 2–3 outside. Widen inward on 26331433 and 1041349667. | S030, 088, street 1/010 | H | 3 |
| NW fork | At x -24, strips z -20.5…-13.5 and -3.5…1 with deep gap | Taper a pale triangular tip near (-22,-10), about 12×5. Preserve turning slip from (-44,-25) to (5,-27), about 4–5 wide. Keep shaded garden edge curved. | S049, 055, 088 | M | 3 |
| SW arm | Near (-42,51) asphalt 7 + 3.5 split by 5.75 of raised soil | One broad grey throat about 15–17 across with narrow movable barricades. Keep the short pale refuge near (-22,15), roughly 11×3. End raised strip before second crossing. | S049, 062, 069 | H | 3 |
| SE arm | At z 80, asphalt x 30.5–37.5 and 41.75–50, soil gap 4.25 | Narrow planted divider about 1–2 near (40,80). Give the rest to traffic and bus pull-in. Taper from (12,23), flare at the fork near (59,116). | S062, 078, 083 | M | 3 |
| Cinema road | (-35,108.5) 7 wide on 26607949 | About 12–15 between edges, easing round the shop wedge. Keep the diagonal approach from (-78,100) open. | S069, 076–078 | M | 2 |
| East divider | Concrete blocks (37,-27) to (62,-28) | Mostly continuous 7–9 m asphalt here. No clear raised run. Check before retaining solid obstacles beside autos. | S055, 087–089 | M | 2 |
| West zebra | Reference (-20,23), continuous span 17 before clipping | Visible short stripes near (-22,13), about 9×2.5 at refuge. Align with kerb breaks. Check other half under shadow. | S049–050 | M | 2 |
| Depot parking | I37–45, 94–97 between (57,31) and (138,40), some 5 floors | Open grey yard x 50–145, z 8–40, curving into bus bays east of terminal. Allow small sheds below. No building row across the drive. | S049, 055, 062, 087 | H | 3 |
| Bus frontage | I29–36, 48–49, from (45,61) to (80,99) | Low broken stall line and open bay outside curved hall. Remove tall fillers. Keep service passage from (31,54) through (57,41), flared to 9–12 at entry. | S062, 076, 083 | H | 3 |
| Terminal annex | (115.5,76.5) straight 17.6×5.2 with two parallel buses | Keep 924858637, dark mottled arc 22–25 deep starting near (76,40). Follow inner bend near (99,60) to (112,84). Fan buses nose-in across it. | S062, 083 | H | 3 |
| Taluk | 7651707 solid 64×42 near (-47,-87), height 10.2. I61–69 crowd the frontage | Brown tile #78483B wings about 8–11 deep around a leafy court 28×19. Outer 65×46 at 39° near (-52,-86). Open 10–15 foreyard along road. | S066, 088–091 | H | 3 |
| Civil Station | 532563629 tiled throughout. I55–58, 60, 73–74, 7–9, 75, 104 along road and drive | Expose weathered cream slab #BAAA96 near (-65,-14), 58×16 at 38°, blue-grey end cap. Keep red return near (-107,10), 15×50 at 39°, dark parallel roof near (-112,13). Open drive before grey PWD wing (-133,-42), 46×16 at 40°. | S030, 069, 088, 134 | H | 3 |
| SW office verge | I10–14 and 83–88 from (-46,27) to (-86,87) | A shaded wall and green strip 20–35 deep. Behind, charcoal links, red hips by (-98,57) and (-133,83), about 16×30 at 40°. Check I98, 105 by the driveway near (-102,96). | S039, 069, 076 | H | 3 |
| NE plot | Bank shell 1130887114 (57,-50), I46 (35,-45), I23 (81,-40), bus shelter (47,-36) | Bare tan #AC9178 walled plot near (58,-45), about 40×18, narrowing east. Keep wall along z -34, dense shade at the west end. Verify shelter and bank frontage date before moving named premises. | S055, 065, 088 | H plot, L use | 3 |
| Dark block | 796363236 (71,-71), 35×23, height 13.5, pink treatment | Broad charcoal #514B4B pitched cap near (81,-74), about 36×32 at 26°, light 8×4 patch. Keep narrow car-lined side street east free of I24–27, 59, 76. Check I92 against dark roof. Roof displacement possible. | S065–066, 089 | M | 3 |
| Dairy kiosk | Freestanding at (28,-37), plus separate OSM booth (26,-86) | Street account puts shop in frontage near (36,-39). Above shows shade and edge of yard. Recheck which frontage before merging anything. | S087–089, Caltex today | L | 2 |
| East pump | (42.2,-9.4), 17.2 runs N–S, 10.8 E–W | Pale ribbed core near (44,-8), about 15×12 long side E–W, dark narrow west edge. Check fascia overhang and pumps before turning. Keep two open drives and planter. | S049, 055, 088 | M | 3 |
| East taper | I1–6, 54, 70–71, 77–79 plus electronics shell (104,3) | Separate grey sheets near (60,-11) 10×15 at -12° and (78,-8) 14×22 at 36°. Pale wedge from (85,2) to (135,-10) in two bays, depths 20 tapering to 6. Avoid a second parallel shop row. | S049, 065, 087 | M | 2 |
| Cinema opposite | I15–18, 47 near z 100–111, I19–22 south of road | Continuous shallow shop backs only on wedge side, about 55×5 at 10° near (0,104). Break at east tree. Leave bare ochre yard near (-44,135), 18×26, check I89–91 against dark adjoining roof. | S069, 076–078 | M | 2 |

## Missing in the game

| Thing | Game (x,z) and size | Place and size to aim for | Frame | Sure | Notice |
|---|---|---|---|---|---|
| Extra crossings | Four scripted mouths, zero crossing nodes | Add short worn set near (-33,45), 6–8×2.5. Broad pale bands across cinema road at (-54,111) and (36,119), about 3 deep. Check if raised strips. | S049, 062, 078 | H first, M bands | 2 |
| NW garden | Wall and tree (-22,-27), no distinct round base | Small pale ring 4–5 across near (-16,-31), inside curved planted corner. Keep street account for monument. | S066, 088–089 | H | 3 |
| Depot shade | Palms (36,23), trees (34,43), (44,43), (73,41) | Overlapping crowns centred near (36,15) Ø22, (43,19) Ø18 and (37,32) Ø16. Move shade toward road, keep (73,41) clear for buses. | S049, 062, 087 | H group | 3 |
| Depot edge | Short wall near (25,10), service strips 3.5 wide | Pale dividing wall from behind pump near (43,6) to (136,-4). Cream cover (61,13) 12×8, narrow mottled roof (101,19) 9×23, long dark shed (142,7) 68×12 at -5°. Clip at radius. Leave bus spaces between. | S049, 055, 087 | M | 2 |
| Bus stop strip | Main stop (47,-36) is elsewhere | By (56,64) run about 25×5 of separate red, grey and blue sheet covers at 55°. Small crown (66,79) Ø10 then bikes in a line to (83,98). Keep wide bare waiting edge. | S062, 078, 083 | H | 3 |
| South corner roof breaks | Front (-2,40), one 13×48 run, separate 532550302 (-9,82) | Retain rounded front and stacked boards. Dark slab near (-7,46) 13×18, weathered middle, salmon sheet #AC6051 near (-10,75) 14×18 at 32°. Check overlap before adding roof. | S049, 069, 078 | M | 2 |
| Inside shop wedge | Irregular 1061452991 around (15,76), isolated small shells | Mottled terrace (10,58) about 17×12, grey L cap (17,68) about 12×12, narrow dark cover (23,87) 8×23 at 34°. Low pale wedge near (-46,93), 18×12 at -25°. | S049, 062, 078 | M | 2 |
| Cinema margins | NS (4,144) 17×31 already present | Grey long roof #726E68 at 4°, narrow lighter edge. Dark companion near (-20,139) roughly 17×32, pale service gap and scattered small roof boxes. Leave narrow lane east near x 34. | S059, 069, 076 | M | 2 |
| North side roofs | Separate shells near (-2,-52), (18,-67), (4,-81) | Small brown tile cluster (4,-54) about 19×14 at 20°, salmon hip (21,-68) 14×19 at 22°, narrow grey ridge (28,-94) 12×13 at 25°. Keep tree gaps. | S066, 088–089 | M | 2 |
| North back plots | Shells around (-7,-109), (13,-116), (32,-132), I51–53, 72, 80–81, 93, 106–108 | Paired red sheets (10,-105) 13×24 at 9°, tan cap (39,-120) 14×15 at 20°, mixed narrow roofs on south lip of cross street z -140. Leave rough yard behind dark block near (77,-111), about 27×19. | S065–066, 089 | M | 1 |
| NE side roofs | Shells (113,-41), (129,-57), I28 | Dark low return near (107,-44), 18×12 at 18°, salmon hip (130,-57) 22×13 at 25°, pale flat with one dark round spot near (148,-53). | S055, 087–088 | M | 1 |
| Taluk ends | I50, 82, 103 and generic shells | Pale open bays (-100,-103) 22×25 at 39°, buff barrel roof near (-106,-127) 31×15 at -15° just clips edge. Red short return (-70,-129) 12×13 at 40°. | S089–092 | M | 2 |
| Garden crowns | Trees (25,-76), (43,-68), I99–102 | Preserve shade over ring (-17,-32) Ø20, smaller (-31,-39) Ø13, (0,-40) Ø15. Larger lobes (41,-83) Ø20, (51,-103) Ø17 and (-10,-122) Ø22. | S066, 088 | M | 2 |
| Office shade | Hero tree (-38,22), scattered lots | Keep it. Join crowns (-46,32) Ø18, (-55,46) Ø24, (-71,65) Ø22, (-84,83) Ø20 behind wall. NW drive pair near (-104,-56) and (-119,-66) Ø18–23. | S030, 069, 088 | M | 3 |
| Small roadside crowns | Stand tree (27,-19), generated (8,108), (53,77), (102,42) | Broaden east shade through (38,-23) Ø15. At south fork add lobes near (42,109) Ø12 and (88,116) Ø15. Check existing procedural trees first. | S055, 062, 078 | M | 2 |

## Ten corrections in order

Paths start at `src/world/` unless shown. Change the generator before refreshing invented plots. Preserve IDs or update all references.

1. Clear depot parking and bus turns — `../../tools/buildings/infill.mjs`, `buildings/infill.ts`, `street/lots.ts`.
2. Give the Maidan road its two broad carriageways — `map/roads.ts`, `map/parse.ts`. Scope widths by way.
3. Open the SW throat and shorten the islands — `map/roads.ts`, `../features/pump/edges.ts`.
4. Make the SE bay, slim divider and curved bus queue — `map/roads.ts`, `buildings/terminalLayout.ts`, `street/furniture.ts`.
5. Open the Taluk courtyard and shaded garden — `map/index.ts`, `buildings/roofs.ts`, `street/placements.ts`.
6. Restore Civil Station roof changes and clear its verge — `buildings/index.ts`, `buildings/infill.ts`.
7. Place the big depot and office crowns — `street/placements.ts`, `street/greenery.ts`, `street/lots.ts`.
8. Reconcile the NE yard, bank and dark roof with dated street evidence — `map/index.ts`, `buildings/placeFronts.ts`.
9. Align pump roof and tapering shops with depot wall — `../features/pump/stations.ts`, `street/placements.ts`, `buildings/infill.ts`.
10. Widen cinema road and align crossings with walking routes — `map/roads.ts`, `traffic/zebra.ts`, `traffic/routes.ts`.

## Keep or check on foot

- **Circle.** Keep radius 10.3 kerb, radius 8 wall, block apron and off-centre fittings. North stripes near (15,-20) fit. Preserve south and NW crossings where obscured. North road spans about 14 m at z -70 in game, close enough. Retain movable barriers. Check the small pump-side refuge (24,-8) from street level.
- **Stands and pumps.** Retain five auto slots (26,-23) to (39,-24) under shade. Vehicles along SW near (-26,31) do not establish a taxi rank. Keep the twin 7.35×6.4 canopies near (-38,70) pending a clear view. The nearby glass, arcade and tower in `buildings/landmarks.ts` at (-48,64), (-49,88), (-35,95) cannot be individually matched in shadow.
- **Limits.** Unresolved small edge roofs, exact trunks, water tanks, billboard faces, floor counts and capture date need ground evidence. [roofs.ts](../../src/world/buildings/roofs.ts) adds tanks and board frames procedurally. Both pump offices and the south corner also have modelled tanks. Keep street evidence for the stacked south hoardings and broad board south of the pump near (41,11). Do not infer tank use from dots or delete a sign because it is edge-on. Heights in `measured.ts` are 2023 estimates. No portrait, signage, viewer labels or imagery to reproduce.
