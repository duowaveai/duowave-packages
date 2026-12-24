"""Alfred, the butler: a bowler hat, a monocle, a bow tie and a cup of tea, and nothing else, so that he reads small."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kin import *  # noqa: E402,F403

both=mat("both","#FFF6E8",.32,coat=.6,sss=.1); fade(both,"#232C4C",2,-.5,-.52); body(both,(.98,.94,.94),(.16,.26)); eyes(.06,.42,1.08)
y=surf(.42,.06)-.14; ring((.42,y,.06),.37,.055,gold,(R(88),0,lean(.42)*.7))
clay([((0,.02,1.1),(.86,.84,.62)),((0,.02,.95),(.9,.88,.34))],black,voxel=.03,smooth=10); ring((0,.02,.74),1.0,.1,black,(R(4),0,0),(1.06,1,.8)); ring((0,.02,.9),.91,.1,red)
bow(-.56,red,1.2)
X,Y,Z=.98,-1.35,-.66; clay([((X,Y,Z),(.42,.42,.26)),((X,Y,Z+.12),(.46,.46,.2)),((X,Y,Z-.18),(.26,.26,.14))],china,voxel=.022,smooth=6); ball((X,Y,Z+.27),(.4,.4,.035),mat("tea","#A5552A",.1,coat=1)); ring((X,Y,Z+.27),.43,.04,china); ring((X+.5,Y,Z+.03),.17,.06,china,(R(90),0,0))
wall("#5A2A1A","#D98B4E",at=6,spread=5.4,center=(0,.4))

studio(key="#FFF3E4", rim="#FFE0B8", key_power=940, rim_power=1100, fill_power=290, target=(0, -.3, .1))
camera(at=(0, -11.5, .8), look=(0, 0, 0.24), lens=92, focus=10.5, stop=2.6)
shoot(out, size, samples)
