# Brief 33: ready-made tools for people, bones, movement and objects

Checked 29 December 2026. Nothing was installed or run: every claim about quality, speed or size in this game is **untested**.

Marks used: **[src]** read at the maker's own page, licence file or repository. **[2nd]** seen only in search summaries or third-party pages. **[?]** not found or not checked.

The game is public and may earn money one day, so "non-commercial" means **no**.

## The six choices

| Area | Use | Fallback | Needs the owner |
| --- | --- | --- | --- |
| 1. Base humans | MakeHuman body through the MPFB2 add-on in Blender | Keep Rocketbox and add pieces and face variants | no |
| 2. Hair and clothes | MakeHuman CC0 asset packs, fitted by MPFB; our own Indian garments | Our present clothes code on today's bodies | no |
| 3. Bones | MPFB's ready rigs for people; UniRig for animals and odd shapes | Mixamo (humans only) | only for the fallback |
| 4. Movement | CC0 and CC BY clip libraries; dance and flips from our own video with SAM 3D Body | Rokoko Vision, or MediaPipe | yes, an account or access request |
| 5. Objects | CC0 libraries first; Stable Fast 3D for special props | TripoSG (shape only) | yes, for Stable Fast 3D |
| 6. Many body types | One base mesh per sex, shape applied once when a person is built | A fixed set of ready-made bodies | no |

**Biggest risk:** the free MakeHuman body may look *less* real than Rocketbox (skin, face, hair), and no ready-made South Asian looks or clothes with a clear open licence were found. So trial 1 is a side-by-side picture, before anything is built on it. This is D7 in the [blueprint](../BLUEPRINT.md).

## 1. Base humans

| Tool | Licence (may the output ship?) | Notes | Mark |
| --- | --- | --- | --- |
| [MPFB2 / MakeHuman](https://github.com/makehumancommunity/mpfb2) | Code GPLv3 (stays in Blender); core assets CC0; [licence](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md): "makes no claim whatsoever over output" | Blender 4.2 or newer. Over 1,200 shape targets (nose, eyes, chin, head, torso, hips, breast, legs ...), age, weight, muscle, height. Updated December 2026 | [src] |
| [Anny (Naver)](https://github.com/naver/anny) | Code Apache 2.0, data CC0 (from MPFB2). Its SMPL-X option is non-commercial: leave it out | The same MakeHuman body as a Python model, infants to elders | [src] |
| [MHR (Meta)](https://github.com/facebookresearch/MHR) | Apache 2.0 | 45 shape numbers, 72 expressions, 7 detail levels, glTF export. No clothes, hair or skin | [src] |
| Microsoft Rocketbox, via [rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs) (today) | MIT | 115 people, about 1.1 MB each at "mid". Fixed bodies; the original repository is archived | [src] |
| [CharMorph](https://github.com/Upliner/CharMorph) | Code GPLv3; licence of its body data not checked | Smaller project | [src] / [?] |
| [MetaHuman](https://www.metahuman.com/license) | "can be used with any engine or creative software"; free under $1M revenue; no use for AI training | Must be made inside Unreal Engine 5.6+, which needs far more than the build laptop (not tried); much heavier than our budget | [src]; weight [?] |
| [SMPL, SMPL-X](https://smpl.is.tue.mpg.de/modellicense.html) | "any use for commercial purposes, is prohibited" (paid licence exists) | **No** | [src] |
| Human Generator (paid Blender add-on) | "Royalty Free" tier; game terms not found | Users report extra work for game export | [2nd] |
| Character Creator (paid) | Export to games allowed with export licences; terms for web not confirmed | Windows, paid | [2nd] |
| Ready Player Me | Closed 31 January 2026 | Gone | [2nd] |
| Avaturn | Free with their branding, paid tiers high; export terms not read | Outside service and account | [2nd] / [?] |

**Why MPFB2:** the only one with fine face and body control, clothes that follow the body, rigs, and CC0 output.

**The catch for "all peoples":** its ready ethnicity sliders are only African, Asian and Caucasian [src]. Malayali, Tamil, Bengali, Marathi or Chinese faces must be made by us: many presets from the face targets, plus skin and hair. Each region has every kind of face, so presets should be offered as faces to choose, not as "this is how one people looks" (blueprint question 9).

**Trial (2 hours):** in headless Blender 4.5, build 3 men and 3 women, different ages and builds, with South Asian skin and hair, dressed from the CC0 packs, exported as GLB with a rig. Photograph them in the game's light beside Rocketbox people and a street photo. **It wins if** a second opinion and the owner pick them, a person is under 1.5 MB on a phone, and triangles stay within today's budget. Otherwise D7's fallback applies.

## 2. Hair, beard, clothes

- [Asset packs](https://static.makehumancommunity.org/assets/assetpacks.html) [src]: shirts, pants, skirts, dresses, suits, shoes, hats, glasses, beards, hair, skins, sitting and sports poses. **Some packs are CC0, some CC-BY**: CC-BY ones need a line in `CREDITS.md`. Hair 01 is described as "mostly low-poly and stylized"; the better Hair 02 is CC-BY.
- Clothes are MHCLO assets that MPFB refits to any shape of this body, so one shirt serves every build. They fit this body only, not Rocketbox.
- **Mundu, saree, kurta:** none seen in the pack list. Sketchfab and shop sites have some, mostly paid or with other licences [2nd]; each would need its own check. Plan to model them: mundu and kurta are simple tubes, the saree is the hard one (several hours, several rounds). The free [MakeClothes](https://static.makehumancommunity.org/assets/creatingassets/makeclothes/introduction.html) add-on turns our mesh into a garment that follows the body.
- No cloth simulation in the browser: garments are skinned to the same bones, the hem gets a few extra bones.

**Trial (2 hours):** one mundu and one kurta made once, then put on a thin, an average and a heavy body while walking and sitting. **It wins if** no skin shows through and nobody has to adjust each body by hand.

## 3. Bones

| Tool | Licence | Hardware | For | Mark |
| --- | --- | --- | --- | --- |
| MPFB rigs (game engine, Mixamo-like, CMU) | CC0 assets | laptop | our people; no AI needed | [src] file list |
| [UniRig](https://github.com/VAST-AI-Research/UniRig) | MIT code and weights | 8 GB or more: T4 works | people, animals, objects | [src] |
| [Puppeteer](https://github.com/Seed3D/Puppeteer) | Apache 2.0 code and weights | CUDA; memory not stated | animals and objects, plus video-driven motion | [src] / [?] |
| [Make-It-Animatable](https://github.com/jasongzy/Make-It-Animatable) | MIT code, Apache weights; trained on Mixamo data, a possible doubt | GPU | humanoid characters | [src] |
| [AniGen](https://github.com/VAST-AI-Research/AniGen) | MIT, but a bundled part is non-commercial only | 18 GB: too big | **no** | [src] |
| [Mixamo](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) | royalty free in games [2nd]; raw files must not be handed out, which a public repository would do | web, Adobe login | humans only | [2nd] |
| [AccuRIG](https://actorcore.reallusion.com/static-page/auto-rig/pre_page/accurig/accurig.html) | free, commercial use per staff forum reply | Windows app | humans | [2nd] |
| Rigify (inside Blender) | part of Blender | laptop | hand-placed rigs | [?] not checked |
| Tripo auto-rig | free-plan terms contradict each other | web | avoid on the free plan | [2nd] |

**Trial (2 hours):** UniRig on the T4 on one street animal (a dog or cat) and one handcart. **It wins if** a walk plays on the animal with no torn legs, which is faster and better than our hand-placed bones.

## 4. Movement

### Clip libraries

| Library | Licence | Use it? | Mark |
| --- | --- | --- | --- |
| Quaternius [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) and [2](https://quaternius.com/packs/universalanimationlibrary2.html) | CC0, 130+ clips in the second; part free, all with the paid version; GLB | **yes**; parkour and combat listed, check the clip list for flip and dance | [src] |
| [CMU mocap](http://mocap.cs.cmu.edu) (already used for the run) | free in products, data not to be resold | **yes** | [src] (credits file) |
| [100STYLE](https://www.ianxmason.com/100style/) | CC BY 4.0 | **yes**, many walking styles; credit needed | [src] |
| [BONES-SEED](https://bones.studio/info/seed-license) | own licence: academics, or companies under $1M revenue; ends if that is passed | only if wanted, read it first | [src] |
| [LAFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) | CC BY-NC-ND | **no** | [src] |
| [Bandai Namco](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset) | CC BY-NC 4.0 | **no** | [src] |
| Truebones, Rokoko free library | Rokoko: "including commercial ones"; Truebones not checked | Rokoko: possible | [src] / [?] |

### Dance steps and a flip from a phone video

| Tool | Licence | Runs on | Use it? | Mark |
| --- | --- | --- | --- | --- |
| [SAM 3D Body](https://github.com/facebookresearch/sam-3d-body) | SAM License: "worldwide ... royalty-free"; rig is Apache | GPU; T4 fit not confirmed; download needs approved access | **first choice**. Works frame by frame: needs smoothing and foot locking | [src] |
| [Rokoko Vision](https://www.rokoko.com/pricing) | free plan: 30 s of video a month, FBX export; rights to the result not stated on that page | web, account | quick test; read terms before shipping | [src] / [?] |
| [MediaPipe Pose](https://github.com/google-ai-edge/mediapipe) | Apache 2.0 | laptop CPU or browser | fallback without accounts; rougher, we write the retarget | [src] licence |
| [GVHMR](https://github.com/zju3dv/GVHMR) | registration licence: commercial entertainment not licensed | GPU | **no** | [src] |
| [WHAM](https://github.com/yohanshin/WHAM), [TRAM](https://github.com/yufu-wang/tram) | code MIT, but they need SMPL (non-commercial) | GPU | **no** | [src] |
| [FlowHMR](https://github.com/flowhmr/flowhmr) | code Apache, needs the SMPL-H body | 12 GB | **no** | [src] |
| DeepMotion, Plask | free plans personal use only | web | no on free | [2nd] |
| Move AI | free-credit terms not found | phone | not checked | [2nd] |

A fast flip filmed by one phone is the hardest case for all of these; expect hand repair. Film only people who agree, and our own steps rather than a film's choreography.

### Words to motion, retargeting, in the browser

- [Kimodo](https://github.com/nv-tlabs/kimodo) [src]: code Apache 2.0; the SOMA weights are under the NVIDIA Open Model licence (commercial use, NVIDIA claims no output [2nd]). Its SMPL-X model is research only. About 17 GB of video memory, under 3 GB with the text encoder on the CPU. The text encoder may need gated access [?].
- [HY-Motion](https://github.com/Tencent-Hunyuan/HY-Motion-1.0) [src]: **no**. The licence excludes the EU, UK and South Korea, outputs included, and needs 24 GB.
- Retarget once, offline, in Blender, to our one skeleton. three.js has `SkeletonUtils.retargetClip` and `CCDIKSolver` (feet on the ground, hand on a cup) [src for retarget]; ragdoll falls can use Rapier joints, already in the game.

**Trial (2 hours):** first put 3 library clips (idle, walk, a gesture) on the trial person from area 1. Then one 10-second dance video through SAM 3D Body (or MediaPipe if access is not there yet). **It wins if**, played beside the video, the steps are recognised, feet do not slide, and it beats a hand-keyed version of the same 10 seconds.

## 5. Objects, vehicles, shops, trees, animals

**First look for a CC0 model:** [Poly Haven](https://polyhaven.com/license), [ambientCG](https://docs.ambientcg.com/license/) (mostly materials), [Kenney](https://kenney.nl/support) and [Quaternius](https://quaternius.com) (simple cartoon-like style, may clash with our realism) [src for the first three]. Autorickshaws, KSRTC buses, shop fronts and rain trees will mostly stay our own work from photos.

| Image to 3D | Licence | Fits a T4 (16 GB)? | Verdict | Mark |
| --- | --- | --- | --- | --- |
| [Stable Fast 3D](https://github.com/Stability-AI/stable-fast-3d) | Stability Community: free under $1M revenue, commercial use needs registration; "You own any outputs" | expected yes, not confirmed | **first choice**, textured | [src] / [?] |
| [TripoSG](https://github.com/VAST-AI-Research/TripoSG) | MIT code and weights; its demo background remover is non-commercial, swap it | yes, 8 GB | fallback, shape only | [src] |
| [TRELLIS](https://github.com/microsoft/TRELLIS) (first version) | MIT; uses NVIDIA's nvdiffrast, whose licence is research only | 16 GB, tight | avoid unless that is cleared | [src] |
| [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) | MIT, same kind of NVIDIA parts | no, 24 GB | no | [src] |
| [SAM 3D Objects](https://github.com/facebookresearch/sam-3d-objects) | SAM License | no, 32 GB | no | [src] |
| [Hunyuan3D 2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1) | "DOES NOT APPLY IN THE EUROPEAN UNION, UNITED KINGDOM AND SOUTH KOREA"; no display of output outside the territory | | **no** for a public web game | [src] |
| [Hunyuan3D 2.0](https://github.com/Tencent-Hunyuan/Hunyuan3D-2) (asked by the owner, 29 December) | Licence read: rule 5c forbids showing its output in the EU, the UK and South Korea; our address opens everywhere | yes: 6 GB for the shape, 16 GB with textures | **no** for the public game; fine for private tries only. Use Stable Fast 3D or TripoSG on Colab instead | [src] |

Photograph the object ourselves. Never feed in brand logos, film characters or a real person's face without the right to.

**Finishing chain** (all free, all on the laptop): Blender (clean, cut triangles, bake detail to a normal map), [xatlas](https://github.com/jpcy/xatlas) (UV, MIT), [glTF-Transform](https://github.com/donmccurdy/glTF-Transform) (MIT) with [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT), [KTX2](https://github.com/KhronosGroup/KTX-Software) textures, 2 or 3 detail levels.

**Trial (2 hours):** one real street object (a gas cylinder, a scooter or a plastic chair) made both ways: generated, then finished. **It wins if** at the same triangle and file size it looks better beside the photo than our hand-built one, in less time.

## 6. Many body types in a web game

How others do it [2nd, mostly blogs and forum posts, no measured study found]:

- One base mesh, shapes stored as morph targets ([Mint guide](https://docs.mint.gg/guides/ready-player-me-avaturn-and-mpfb2-modular-3d-avatar-rigging-and-glb-guide)).
- Keep live morphs off the body: [a browser world](https://app.cinevva.com/blog/2026-05-08-open-world-browser-part-23-avatars-and-voice) found morphs the main cost at 50 people; rocketbox-threejs keeps them on head and hair only [src].
- [Bake](https://discourse.threejs.org/t/overcoming-morph-target-limitations/14937) a player's body shape into data once instead of blending every frame.
- Merge the worn pieces and put their textures on [one atlas](https://github.com/nirholas/three.ws/blob/main/docs/character-studio.md).

**Choice:** ship the base body, the garments and about 20 to 30 useful sliders (not all 1,200). When a person is created, the browser adds the chosen shapes into body and clothes once, then merges them: no morph cost per frame, one or two draw calls per person. Face expressions, if any, stay on the head. The look travels online as slider numbers (look format 2, D1).

**Fallback:** 8 to 12 finished bodies exported from Blender, players pick one. No sliders, no runtime code.

**Trial (2 hours):** body plus one shirt with 6 sliders; build 20 different people. **It wins if** download stays under 1.5 MB, building one takes well under a second on a phone, and frame rate is no worse than with 20 Rocketbox people.

## Order of work, and who does what

1. Trial 1 (person beside photo). No owner needed. Everything else depends on it.
2. Trial 6, then trial 2 (mundu), if trial 1 wins.
3. Trials 3, 4 and 5 are independent of that and can run any time.

| Only the owner can | For |
| --- | --- |
| Request access on Hugging Face (SAM 3D Body; Stable Fast 3D; maybe Kimodo's text encoder) | areas 4, 5 |
| Register for Stability's commercial use | area 5, before shipping |
| Make a Rokoko or Adobe (Mixamo) account | fallbacks |
| Film the dance or flip on a phone, with the dancer's consent | area 4 |
| Say which people look right | every trial |

Runs without him: all Blender work, CC0 and CC BY downloads, UniRig, TripoSG, MediaPipe, the finishing chain. Cloud graphics jobs follow the usual balance check.

## Not verified

- Nothing was run: T4 fit for SAM 3D Body and Stable Fast 3D, MPFB headless in Blender 4.5, size and triangles of an exported person, and the South Asian look.
- Licences of single community assets on MakeHuman, Sketchfab or elsewhere: check each one before it enters the game, and add its row to `CREDITS.md` first.

## Trial 1, result

Run 29 December 2026 with Blender 4.5 LTS (headless) and MPFB 2.0.18. **Verdict: not yet. Keep today's people in the game (D7's fallback).** MakeHuman wins on variety and builds and loses on the face, which is what is looked at most. Judged by the agent that built it only: no second opinion and no owner yet. Nothing is wired into the game.

| Point | Better | Why |
| --- | --- | --- |
| Face | **today's** | The MakeHuman skins are pale drawings: smooth, mask-like, little detail, flat eyes. Skin tone still comes out uneven from person to person (the youngest woman too light). The six faces look related. Rocketbox's photographed faces read as more alive |
| Hair | neither | Cleaner edges and a good moustache, but it sits like a cap; the oldest man's hairline shows an odd shape. None has the thick volume seen in street photos |
| Clothes | MakeHuman in detail, today's in fit for Kerala | Real folds, buttons, jeans, bare feet in sandals. But all Western: no mundu, saree, kurta or head scarf, and one sweater and one roll collar are wrong for the climate |
| Hands | about even | Good shape on both; ours take the skin tone evenly |
| Body | **MakeHuman** | Age, weight and height come from numbers. Heavy could be pushed much further than tried here |
| Variety | **MakeHuman** | Every person is a few lines in `tools/people/bodies.json` |

Beside openly licensed street photos from Kerala (looked at, not stored) neither set is close; the MakeHuman faces are farther from them than Rocketbox's.

**Size.** Six people, each one GLB of 386 to 575 KB (today's `mid` file: about 1.2 to 1.7 MB), 14,400 to 15,000 triangles (today's `mid`: 6,500 to 9,800; `low`: 3,600 to 6,000), one mesh, one material, a colour picture of 2048 and a normal picture of 1024. **The download is small, the memory is not:** unpacked, the two pictures are about 28 MB a person, far too much for a crowd on a phone (600 MB limit). The game would need 1024 pictures or a shared atlas, and a `low` level.

**Movement.** Today's clips play: the GLB carries today's `Bip01` skeleton, moved to the new joints, each bone's rest turn corrected (`skeleton()` in `make-body.py`). No clip track is left without a bone. At play time two things are done to a clip (`fit()` in `body-look.js`): every position track but the hips' is dropped, and the hips' is scaled to the body's height. Standing (`idle_breathe`) and walking were checked in pictures: arms, legs and feet move as on today's people. Not checked: sitting, riding, running, gestures, moving face.

**How to repeat.** `blender -b --factory-startup -P tools/people/make-body.py -- --data <unpacked packs> --rocketbox public/assets/people --out public/assets/trial --log <file>`, with `BLENDER_USER_RESOURCES` pointing at a folder of its own that holds the MPFB extension in `extensions/user_default/mpfb`, and `gltf-transform` installed. Then `node tools/people/body-look.mjs final` (pictures: `captures/final-whole|half|face|hands|walk.png`, trial left, today's right). Packs needed: MakeHuman system assets, system clothes materials 01, shirts 01, pants 01, bodyparts 05, and the flip-flops from shoes 02.

**Licences of what the six wear.** MPFB's code is GPL and stays in Blender.

| Asset | Licence | Maker |
| --- | --- | --- |
| Base body, shape targets, rig | CC0 | MakeHuman |
| Skins (young, middle-aged, old Caucasian, both sexes), eyes, brown eye picture, eyelashes01, eyebrow001 | CC0 | MakeHuman system assets |
| Hair short01, short04, long01, ponytail01 | CC0 | MakeHuman system assets |
| male_casualsuit01, male_casualsuit03, female_elegantsuit01 | CC0 | MakeHuman system assets |
| White shirt material for male_casualsuit01 | CC0 | Margaret Toigo |
| toigo_basic_tucked_t-shirt, toigo_fisherman_sweater, toigo_harem_pants, toigo_wool_pants | CC0 | Margaret Toigo |
| namuhekam_male_polo_shirt | CC0 | namuhekam |
| rehmanpolanski_moustache_viking | CC0 | RehmanPolanski |
| elvs_male_flip_flop_sandals1 | **CC BY** (needs a line in `CREDITS.md` if it ships) | Elvaerwyn |

`dressupdoc_sandals1` was left out: the pack list says CC BY, the file's own header says AGPL3. Some other community assets in the packs carry AGPL3 headers too: read the header of every new one.

**A full switch would cost**, roughly, 12 to 20 hours of agent work: (1) faces and skin good enough to win, the uncertain part, since no open South Asian skins were found; (2) mundu, kurta, saree and head scarf made with MakeClothes; (3) loader, shared atlas, `low` level, clothes dyeing and clip fitting in the game; (4) the player's own person and costumes, which are cut to Rocketbox meshes today; (5) sliders and ready-made peoples; (6) phone memory and frame rate. **Next, if at all:** a two-hour trial on the face only, and stop if it still loses.

**Not checked:** a phone, frame rate, GPU memory in the running game, rain and evening light, the crowd's material (it drops normal maps).

**Second look, by the lead (did not build it).** Agreed on the faces: smooth and mask-like, and the skins are European ones tinted brown, so nobody looks Malayali. Against the report: hair (denser, no torn patches as on today's young man) and trousers, shirts and sandals are clearly better than today's flat, one-coloured clothes. So the body, hair and clothes are worth having and only the face stands in the way. Next trial, after the faults of brief 36 are live: the face alone, two hours, with a skin painted for South Asian faces (pores, darker lids and lips, uneven tone) and stronger face shapes; shown to the owner beside today's. If it loses again, stop and dress today's people better.
