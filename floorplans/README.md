# Floor plans

Every room in the app comes from the JSON files in this folder. To add a room type, add one file. To add a hall, add one hall file plus its room-type files. No code changes needed.

```
floorplans/
  halls/<hall>.json             finishes for the 3D view (floor, wall finish, heat, closets, windows)
  rooms/<hall>/<type>.json      one room type and every room number that has it
```

After editing, run `npm run floorplans`. It checks every file and rebuilds `src/floorplans/registry.generated.json`, which the app reads. `npm run dev` and `npm run build` run it for you, and it stops with a clear message if something is off: a window off its wall, a closet outside the room, the same room number listed twice, furniture for the wrong number of people.

## Coordinates

All measurements are in **feet**, measured on the inside of the walls. Picture the room from above with the **corridor (door) wall at the top**:

- `x` runs along the corridor wall, from the left wall (`x = 0`) to the right wall (`x = w`).
- `z` runs from the corridor wall (`z = 0`) to the window wall (`z = d`).
- Wall codes: `C` corridor/door wall, `W` window wall, `L` left wall, `R` right wall. For an inside wall, use a plane: `X11.5+` is the +x face of a wall at x = 11.5, and `Z10.8-` is the −z face of a wall at z = 10.8.

BC's IR&P plans are drawn at 1/16″ = 1′-0″, so 1 ft = 4.5 pt on the PDF page. Measure from wall centre lines, then subtract about 4″.

## Hall file

`style` sets what the 3D view draws: `floor` (hardwood, tile or carpet) and `floorColor`, `wall` colour and `wallFinish` (plaster or cinderblock), `heat` (radiator or baseboard), `closets` (built-in or wardrobe), `windows` (wide or tall), and the `wood` and `trim` colours. Set `finishesConfirmed` to true once someone has checked them against the real hall.

## Room type file

```jsonc
{
  "id": "williams/x23-triple",          // must match the file path
  "hall": "williams",
  "label": "Triple (L-shaped)",
  "occupancy": 3,
  "rooms": ["123", "223", "323"],        // every room number with this layout
  "size": { "w": 22.2, "d": 16.1 },

  // Option 1: start from a template (fills doors, windows, closets and furniture layouts)
  "template": "double",                  // double | single | quad | triple-two-rooms | triple-open | quad-open

  // Option 2: describe the room yourself. Any of these also overrides a template.
  "doors":      [{ "wall": "C", "from": 4.2, "to": 7.2 }],
  "windows":    [{ "wall": "W", "center": 5.8, "width": 4.4 }],     // wall W, L or R
  "closets":    [{ "x": 0, "z": 0, "w": 3.5, "d": 2.4, "type": "built-in" }],   // or "wardrobe"
  "partitions": [{ "from": [11.5, 9], "to": [11.5, 16.1] }],       // inside walls
  "blocks":     [{ "x0": 0, "z0": 10.8, "x1": 3.2, "z1": 16.1, "height": 5, "why": "attic knee wall" }],
  "slopes":     [{ "x0": 0, "x1": 3.2, "z0": 8.3, "z1": 10.8 }],   // ceiling slopes from 8.5 ft down to 5 ft
  "radiators":  [{ "wall": "W", "center": 5.8, "width": 3.5 }],    // optional; default: under each window
  "outlets":    [{ "wall": "L", "at": 3 }],                         // optional
  "builtIns":   [{ "kind": "shelf", "x": 0, "z": 4, "w": 1, "d": 4, "h": 6 }],  // optional

  // Furniture: omit to use the template's layouts, "auto" to let the app arrange it,
  // or name your own layouts (see williams/x23-triple.json for an example).
  "layouts": "auto",

  "extends": "williams/x23-triple",      // reuse another type's geometry; override anything here
  "confirmed": false,                     // shows "approximate" in the app until someone checks it
  "source": { "pdf": "Williams_All_Floors.pdf", "pages": "3-4", "note": "…" }
}
```

A layout lists the BC furniture (`bed`, `desk`, `dresser`) as `[type, wall, s, resident, options]`. `s` is the item's centre along that wall, and `options.h` (1 or −1) says which way the head of a bed points along the wall. `spots` hold shared decor: `rug` as `[x, z, w, d]`, `fridge` as `[wall, s]`, and `seat`, `lamp` and `plant` as `[x, z]`.

## Adding a new plan

1. Find the room types in the PDF (singles, doubles, triples, quads, suite bedrooms).
2. Measure one room of each type. For a standard shape, `size` plus a `template` is enough.
3. List every room number that shares the layout. Leave out RA rooms and staff rooms.
4. Set `"confirmed": false` for anything estimated, and write what's uncertain in `source.note`.
5. Run `npm run floorplans`.

## Still to confirm

- Roncalli, Welch, Xavier, Walsh and Rubenstein finishes (floor type, heating, closets) are educated guesses.
- Attic rooms (4th floors of Williams, Roncalli, Welch and Xavier): dormer positions are approximate.
- Welch and Roncalli x29 quads: about 15′ × 21½′, ±1 ft.
- Walsh and Rubenstein room lists were read automatically from the PDFs, and Rubenstein bedroom occupancy isn't confirmed.
