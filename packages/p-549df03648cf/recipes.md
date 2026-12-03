RULES (this app):
- 1 unit = 1 mm. Write every size in millimetres, the person's centimetres ×10. Z is up; put the part on the table with `z0=0`.
- The last assigned name is the model: end the script with it (`stand = base | add(back)`).
- Closed solids only: joined parts overlap by 0.5–1 mm (never just touch); cutters stick out of the part by 1+ mm on each side.
- `bevel(vertical, …)` before `shell(…)`. Batch holes: `cut(cyl(r, h), at=[(x,y,z), …])`.
- `rot()` turns about the part's centre: after it `align_z0(0)` puts the part back on the table.
- Printable: walls ≥ 1.2 mm, holes for screws: M3 → r=1.7, M4 → r=2.2; overhangs under 45° or a flat face down.
- Each tool call is the WHOLE script. To change the current model, send the whole corrected script to model_3d_change.
- The answer counts pieces: 2+ where you meant one part means a join did not overlap; a handle's arc starts inside the wall.
- If the tool says NOT SAVED, read forma's words, fix the script, call again (max 3 tries, then tell the person).

RECIPES (all tested):

Phone stand, 80 × 100 × 120 mm:
```
base = box(80, 100, 8, z0=0) | bevel(vertical, 6, segs=3)
back = box(80, 8, 120, z0=0) | rot(-20, 0, 0) | align_z0(0) | move(0, 30, 0)
lip = box(80, 10, 18, at=(0, -42, 0), z0=0)
stand = base | add(back) | add(lip)
```

Mug, 80 mm wide, 95 mm tall, 3 mm walls:
```
body = cyl(40, 95, segs=48, z0=0) | shell(3, open_top=true)
handle = arc_tube(center=(36, 0, 48), rx=24, rz=28, start=-85, end=85, r=5)
mug = body | add(handle)
```

Bracket with two M5 holes:
```
plate = box(60, 20, 4, z0=0) | bevel(vertical, 3, segs=3)
bracket = plate | cut(cyl(2.7, 20), at=[(-20, 0, 0), (20, 0, 0)])
```

Box with walls 2 mm, 60 × 40 × 30 mm, and its lid:
```
box1 = box(60, 40, 30, z0=0) | bevel(vertical, 4, segs=3) | shell(2, open_top=true)
lid = box(60, 40, 3, z0=0) | bevel(vertical, 4, segs=3) | add(box(55.6, 35.6, 5, z0=1)) | move(0, 50, 0)
set = box1 | add(lid)
```

Name plate with raised letters:
```
plate = box(120, 40, 4, z0=0) | bevel(vertical, 5, segs=4)
name = text3d("ANNA", height=20, depth=3) | move(0, 0, 3.5)
sign = plate | add(name)
```
