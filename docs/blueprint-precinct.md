# Police station, ground floor: blueprint

A small district station, the way real ones are planned. 1 tile ≈ 1 m. Front (street) at the bottom.
The generator works on a canonical plan; for other plot sizes the same rules scale.

```
 y   x: 1 2 3 4 | 5 6 7 | 8 9 10 11 12 13
 1   [C1 bunk  ▥|cust  ][stair]  |  INTERVIEW: cam   det det
 2   [C1 wc    ▥|corr  ][stair]  |  rec     [ table  ]
 3   ═══ wall ═══|      [land ]  |          suspect
 4   [C2 bunk  ▥|      ][corr ] D|                 file
 5   [C2 wc    ▥|      ][     ]  ═════════════════════
 6   ═══ wall ═══|      [     ]  |  WC (men)  |  WC (women)
 7   [C3 bunk  ▥|     D][     ]  |  toilet    |  toilet
 8   [C3 wc    ▥|      ][     ]  |  basin     |  basin
 9   ══════════ D ═══════ D ═════ D ══════════ D ═══
10   file  printer   [ROSTER BOARD]    coffee  file
11     ch        ch        ch
12   [desk]   [desk]   [desk]        ← pairs back to back,
13   [desk]   [desk]   [desk]          monitors meet in the middle
14     ch        ch        ch
15   aisle (to the cell door, the WCs, the corridor)
16   file                                    cooler
17          duty ch  duty ch
18   [====== FRONT DESK, glass on the public side ======][gate]
19   bench                                     bench
20   bench          PUBLIC AREA                bench
21   bench                                     bench
22   plant              [mat]            notices
23   ═══ window ═══════ DOOR ════════ window ═══
```

## Zones
1. **Public area** (rows 19–22): door mat inside the door, benches along both side walls facing the
   middle, a notice board, a plant. Nothing of the staff's here (no filing cabinets, no lockers).
2. **Front desk** (row 18): a counter right across, with a glass screen on the public side and a low
   swing gate at the far end, the only way through. Two duty places at its middle: monitor, keyboard,
   mouse and phone on the staff side, a chair behind each, a bell on the public side.
3. **Squad room** (rows 10–17): desks in pairs back to back. Each desk is one workplace: monitor at
   the back edge facing the chair, keyboard in front of it, mouse on a pad to the right, phone and
   papers on the other half, a mug. The chair pulled up to the desk, its back to the aisle. Aisles of
   one tile round every cluster, and a clear way from the gate to every door. Along the back wall:
   the duty roster board, a printer, a coffee table, filing cabinets in the corners.
4. **Custody** (back left): a custody corridor along the cells to both doors; three cells of 3 × 2, each
   with a steel bunk, a steel toilet, barred front with a barred door. Detainees lie on the bunks.
5. **Interview room** (back right): a table in the middle, the suspect's chair on the far side, two
   chairs for the detectives facing him, a recorder on the table, a camera up in the corner.
6. **Staff WCs** (back right, 2 × 3 each): single rooms, the toilet at the far end, the basin by the
   door, a mirror over it. No cubicles, no urinals: they don't fit a room of this size.
7. **Stair corridor**: stone-tiled floor like the rest of the station, not wood.

## Finishes
- Station floor: large grey vinyl tiles with faint joints (not wood, not brick).
- Cells: bare concrete. WCs: small white wall-to-wall tiles.
- Doors: a clear opening in the wall with a light sill, and the leaf drawn as a panel with an edge.
- Chairs: a seat, a back on the side away from the desk, armrests: readable as a chair.

## Iterations
Each round: draw → plan view (`lab/plan.html?kind=police`) and in game (`lab/city.html?start=police`)
→ compare with this blueprint → list what's wrong → change → again.
