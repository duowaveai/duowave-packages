"""The Feed's icon: Deevi the director, a clapper for a hat; the home makes its own short serials.

    /Applications/Blender.app/Contents/MacOS/Blender -b -P art/apps/feed.py -- <out.png> [size] [samples]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *  # noqa: F403

out, size, samples = args()
open_scene()
black = mat("black", "#15131A", 0.3, coat=0.6)
white = mat("white", "#FFFFFF", 0.35, sss=0.1, coat=0.5)


def clapper(at, long, high, deep, turn, stripes=5):
    """A bar of a clapperboard, its stripes leaning."""
    holder = under("clapper")
    hold(holder, box((long / 2, 0, 0), (long, deep, high), black, bevel=0.07))
    step = long / stripes
    for index in range(stripes):
        x = step * (index + 0.32)
        lean = high * 0.5
        shape = [(x, -high / 2), (x + step * 0.46, -high / 2), (x + step * 0.46 + lean, high / 2), (x + lean, high / 2)]
        shape = [(max(0.03, min(long - 0.03, px)), z) for px, z in shape]
        hold(holder, slab(shape, 0.03, white, at=(0, -deep / 2 - 0.012, 0), bevel=0.01))
    holder.location, holder.rotation_euler = at, turn
    return holder


deevi(at=(0.02, 0, -0.6), scale=1.25, look=(0.04, 0.02), turn=(math.radians(-3), 0, math.radians(6)))
clapper((-1.2, -0.3, 0.71), 2.5, 0.41, 0.82, (0, math.radians(-1), math.radians(6)))
clapper((-1.2, -0.3, 1.08), 2.5, 0.41, 0.82, (0, math.radians(-17), math.radians(6)))
ball((-1.04, -0.73, 0.9), 0.1, mat("pin", "#FFC94D", 0.2, metal=1.0), seg=32)
sky("#FF5C7A", "#7A2BE8", spread=6.5, spot="#FF8FA0", spot_at=(0, -0.6))

studio(key="#FFF1E0", rim="#E3CFFF", key_power=950, rim_power=1000, fill_power=260, target=(0, 0, 0))
camera(at=(0, -11, 0.5), look=(0, 0, 0.05), lens=88)
shoot(out, size, samples)
