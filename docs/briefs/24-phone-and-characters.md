# Brief 24: opens on a phone, characters with costumes (29 December 2026)

From the owner's fifteenth message ([OWNER-NOTES.md](../OWNER-NOTES.md)). Two lanes, no shared files.

## Lane A: phone and quick start (lead)
Files: `index.html`, `src/core/main.ts`, `src/core/device.ts`, `src/look/`, `src/people/models.ts`, `src/people/index.ts`, `src/features/menu/index.ts`, `src/features/menu/style.ts`, `tools/memory.mjs`, `public/_headers`.
**Cause, measured 29 December:** on a phone-sized screen the game holds 1.1 GB (608 MB on the graphics chip, about 490 MB in script). iPhone Safari ends such a page, loads it again, and after the second time says "A problem repeatedly occurred".
1. The start screen loads only the player and a still picture of the junction. The street loads after Play, behind the loading picture. While somebody chooses, the files are fetched quietly.
2. A phone profile: small textures, small shadows, no mirror, shapes freed from script memory once they lie on the graphics chip.
3. If a phone still ends the page, the next visit notices and starts lighter by itself.
Done when: start screen in under 5 s on this laptop, phone profile under 450 MB together, all checks pass, and it opens on the owner's phone.

## Lane B: scarf, collars, characters
Files: `src/core/body.ts`, `src/core/costumes.ts` (new), `src/core/avatar.ts`, `src/features/menu/panel.ts`, `tools/people/dress-look.mjs` (new). Nothing else.
1. **First: scarf and collars.** Meera from behind: the scarf ends in a torn, jagged edge over the top (it is a per-vertex mask on a coarse mesh: `rChan`, `scarfMask`). Collars and wrists fade to white on some bodies (soft masks between skin and cloth let the original texture through: `neckSkin`, `throat`, `cuffT`, `skinMask`). Ananya wears a hood under "Hair". Every edge must be a clean line at 1.5 m distance, from the front, the side and behind, on all 8 bodies, with shirt and jacket.
2. **Then characters.** New people in `AVATAR_BODIES`, appended (indices 0 to 7 stay, so saved avatars and the online code keep working), each a Rocketbox body plus a costume. They come first in the Person list and are the first-visitor pool; the player can still change the name and everything else that does not contradict the costume.
   - **Gandhiji**: bald, round wire glasses, grey-white moustache, bare chest with a white shawl over one shoulder, white folded mundu, walking stick, sandals.
   - **Ezhuthachan** (father of Malayalam writing): long hair tied up, long grey beard, bare chest, shoulder cloth, mundu, palm-leaf book under the arm.
   - **Modi**: short white beard and white hair, rimless glasses, white kurta with sleeveless jacket, white trousers.
   - **Pablo Escobar**: dark curly hair, thick moustache, open-collar patterned shirt, jeans.
   - **Bin Laden**: white turban, long dark beard with grey, long white shirt with a plain field jacket.
   Recognised by clothes, hair, beard and props, in the same friendly style as the other people. No weapons, no flags, party signs or slogans, nothing that mocks a religion. Names at most 14 letters (`MAX_NAME_LENGTH`).
   Costume pieces are shapes on the same skeleton and the same player material (no new shader, at most one more draw call), hidden for the own eyes like the head (see `eyes`, `makeLimbs`), and beards, glasses and turbans must work with the helmet: the helmet replaces turban and hair.
3. Look, compare, fix: `tools/people/dress-look.mjs` saves one sheet per person (front, side, behind, close-up of head and neck). Study two or three photos of each costume first (only look, nothing copied into the repo).
