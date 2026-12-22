# Artwork and sound guide

**Rule: no AI-generated images, characters or sounds.** The coding agent builds layout, type, colour, simple shapes and motion in code. Anything with character comes from you two or from your real games. When a screen needs something new, the agent adds it here with instructions and uses a plain labelled placeholder until it exists.

## Direction: your real pieces, in 3D

You photograph the pieces from your own box and we turn them into 3D models. The pawn on screen is the pawn you own, which also helps when setting the game up again.

**Not allowed:** tools that invent a 3D model from one image or a text prompt, such as Meshy or Tripo. We only use tools that measure the real object from many photos.

Only the pawns need scanning. The rest is simple enough to build from measurements or flat photos.

| # | What | How it becomes 3D | What you do |
|---|---|---|---|
| 1 | Pawns | Scanned | 3D scan, below |
| 2 | Banknotes, one per value | Flat photo on a thin sheet that can bend and stack | Flat photo, below |
| 3 | Houses, hotels, dice | Built by the agent in code | Houses and hotels done; dice: measure with a ruler, one photo |
| 4 | Board | Shown as is: you tap a property on it to set its owner, buildings and mortgage | Done: scanned |
| 5 | Title deeds | Not needed: the board has every name, colour and price | – |
| 6 | Player avatars | Stay flat | Drawings, below |
| 7 | Sounds: banknotes, a pawn landing, dice, the box closing | – | 2–3 recordings of each, below |
| 8 | App icon | Stays flat. `public/icon-*.png` is a **stand-in** drawn in code | Letter the “Já volto” sign by hand with a thick marker on white paper, and photograph it from above. It replaces the icon and the sign in the app |

## What we have now

Good enough to build the app. The stand-ins get replaced later, one at a time, keeping the same file name where the format stays the same.

| In `assets/monopoly/` | Made from | State |
|---|---|---|
| `board.webp` | Board scan, seen from straight above | Final, unless the smudged GRÁTIS and VISITANTE in the corners bother you |
| `note-*.webp`, 7 values | Money scan | Final, except the 20 and 50, which are slightly wavy where the paper curled |
| `card-jail-free-*.webp`, `card-back-*.webp` | Photos; `chest` is Cofre, `chance` is Sorte | Final |
| `pawn-*.webp`, 8 pawns | Cut out of one photo by hand-traced outlines | **Stand-ins:** flat, one side only. The hat is seen from above |
| `house.glb`, `hotel.glb` | Built in code from the photo | **Stand-ins:** length and height measured, depth estimated |

To rebuild them: `uv run scripts/assets/monopoly.py`. The corner and outline positions in that script belong to these exact photos, so measure them again after replacing a source file.

The original HEIC photos are not in the repository, because they record where they were taken. Git ignores them. Rebuilding the cards and pawns needs a computer that has them.

### Real sizes

Draw the pieces to the same scale as the board. On the full-board view that makes the pawns too small to recognise, so that view needs a marker, such as the pawn in a circle.

| Piece | Length × height |
|---|---|
| Board | 51 × 51 cm (measured) |
| House | 1 × 0.8 cm (measured) |
| Hotel | 2 × 1.3 cm (measured) |
| Pawns, judged from the photo | cat 1.9 × 1.9 · dog 2.2 × 1.5 · hat 1.7 × 1.8 · car 2.8 × 1.1 · sack 1.8 × 1.9 · penguin 1.3 × 2.2 · thimble 1.4 × 1.8 · duck 2.0 × 1.8 cm |

## Order of work

1. **Start the app** with the files above.
2. **One pawn, start to finish.** Pick the chunkiest one, with no thin parts. This proves the method before you spend time on the rest.
3. Look at it together on both phones, then decide.
4. The other pawns and sounds.

## How to scan a pawn (1)

**Tool:** [RealityScan Mobile](https://www.realityscan.com/mobile), by Epic Games. It is free, runs on [iPhone (iOS 16+) and Android phones with ARCore](https://dev.epicgames.com/documentation/realityscan-mobile/RealityScan-System-Requirements-and-Installation), and saves the model to the phone.

**The problem to solve:** scanning works by matching the same spots across photos. On shiny metal the reflections move as you move, so it fails. The piece has to be made matte first. We lose its colour, which is fine: the app adds the metal look back.

1. **Make it matte.** Wash and dry the pawn. Dust it with a thin coat of talc or cornstarch using a soft brush. A slightly speckled coat is better than an even one, because the specks give the app spots to match. Try it on the underside first and check that it washes off. If powder isn't enough, use a vanishing 3D scanning spray such as AESUB Blue, outdoors and following its label.
2. **Set the light.** Use soft light from all sides: a cloudy day by a window is ideal. No flash, lamp or direct sun.
3. **Set the scene.** Put the pawn on a small stand, such as an upturned cup, on top of a newspaper page. You must be able to walk all the way around it.
4. **Take the photos.** Create a scan of an object in the app and follow its prompts. Keep the pawn still and move the phone. Go around three times: level with the pawn, from slightly above, and from high above. Overlap each photo heavily with the last one. If the phone won't focus, move back and use 2× zoom.
5. **Do the underside.** When the app offers it, lay the pawn on its side and go around again. Don't rub off the powder.
6. **Process and export.** Choose the highest quality. Export as GLB if offered, otherwise OBJ.
7. **Send it** with one normal photo of the clean pawn, so the metal can be matched. Wash the pawn.

**If it looks melted or has holes:** add a little more powder, soften the light and take more photos.

**If two good attempts fail,** stop and choose together:
- **[KIRI Engine](https://www.kiriengine.app/blog/kiri-engine-basic-vs-pro):** has a mode for shiny objects, only in the paid Pro plan. Check the price first.
- **RealityScan for desktop:** the same kind of tool with more control, on Windows with a suitable graphics card.
- **A cut-out photo** of that pawn, for pieces too thin to scan.

## What the agent does with a scan

1. Removes loose bits, fills holes and reduces detail, using Blender (free). If a step needs an eye and a mouse, the agent guides you through it one step at a time.
2. Adds the metal look.
3. Shrinks the file with glTF Transform. Target: under 300 KB per pawn, to be checked on real phones.
4. Shows it in the app with Three.js. Live 3D is for a few big moments, such as choosing or placing a pawn. Lists use still pictures made from the same model, so older phones stay fast.

## How to photograph flat things (2, cards)

1. Use even daylight, with no flash and no shadow from the phone.
2. Lay the item flat on plain paper of a contrasting colour, and shoot from straight above.
3. Fill most of the frame and check that the smallest text is readable.
4. Keep the light and distance the same for the whole set. Don't use filters. Send the originals.

## How to make avatars (6)

Draw each other with a thick black marker on white paper, in under two minutes, and photograph it from above. Imperfect is good. Each guest can get one the same way.

## How to record sounds (7)

Use the phone's voice recorder in a quiet room with soft furniture, about 20 cm from the object. Leave a second of silence before and after each sound.

## Where to put them

Put them in `assets-source/monopoly/`, with simple names such as `pawn-car.glb`, `note-500.jpg` and `sound-dice-1.m4a`. Keep the many photos taken for each scan on your computer, not in the repository: they are huge, and only the exported model is needed.

Phone photos also record where they were taken. The files in `assets/` don't carry that, but the originals do, so never commit them.
