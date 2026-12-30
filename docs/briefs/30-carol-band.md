# Brief 30: the carol band sings and dances, music while driving

Order: the owner's twenty-second and twenty-third message ([OWNER-NOTES.md](../OWNER-NOTES.md)). Decisions: D18, D23, D24, D25 in the [blueprint](../BLUEPRINT.md). The recordings are not in this repo.

## The songs
His words: "use main lines of all and dont use full song". Four files, five pieces of music, because the first video has two. From each only the main lines, cut on the beat so that they can repeat without a seam, equally loud, one small file each.

| | From | Beat |
| --- | --- | --- |
| 1 | first video, first music | about 103 a minute |
| 2 | first video, second music | about 152 |
| 3 | second video | about 99 |
| 4 | third video | about 144 |
| 5 | the sound file, chorus | about 144 |

The list in `public/assets/music/songs.json` says for each: file, title, length, beats a minute, moment of the first beat, `cleared`. The public build leaves out every song that is not `"cleared": true`; band and driver then play the drums that are there today.

## The dance (seen in the first video)
Wide stance with bent knees and a bounce on every beat. Steps, each eight beats long, that follow each other:
1. knees up, left and right by turns, arms out;
2. long side step into a lunge, back, other side;
3. one arm thrown up, the other hand on the hip, then changed;
4. forearms rolling in front of the chest, half turn;
5. both arms up in a V, down to the knees, up;
6. clapping above the head, turning once.
Drummer and lantern keep their hands on what they carry and dance with legs, hips and shoulders. **One dances in front and does the flip** ("one should flip"): run-up, both feet off, once around, landing with bent knees, arms up, and the others cheer. Every 32 beats, never when a wall, a person or a vehicle is nearer than 2.5 m. The rough version is enough at first, his words.
With "less motion" switched on in the system: only the bounce, no flip.

## Done when
`tools/christmas-check.mjs` passes, pictures of every step were looked at beside the video, feet do not slide or sink more than 3 cm, the five songs can be chosen, the loop has no audible jump (measured), music while driving follows D23, and `ride1` and the sound check still pass.

## Before it goes public
Ask the owner once whose recordings these are and whether he may use them. Two of them are carol parodies on film songs, sung by other groups.
