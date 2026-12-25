"""The Feed's icon: a ribbon folded into «play», for the short serials the home makes itself.

    /Applications/Blender.app/Contents/MacOS/Blender -b -P art/apps/feed.py -- <out.png> [size] [samples]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *  # noqa: F403

out, size, samples = args()
open_scene()
silk = mat("silk", "#FF5A5F", 0.22, sss=0.2, coat=0.9)
fade(silk, "#FF3D9A", 2, -0.6, 0.5)
fade(silk, "#7B3BFF", 0, 0.1, 1.5)
band = ribbon(rounded([(-1.12, 1.52, 0.884), (1.62, 0, 0.884), (-1.12, -1.52, 0.884)]), silk)
band.rotation_euler = (math.radians(14), 0, math.radians(-26))
sky("#1A0B3B", "#3A1478", spread=6.0, spot="#7A3BFF", spot_at=(0, 0))

studio(key="#FFF1E0", rim="#E3CFFF", key_power=950, rim_power=1000, fill_power=260, target=(0, 0, 0))
camera(at=(0, -11, 0.5), look=(0, 0, 0.05), lens=88)
shoot(out, size, samples)
