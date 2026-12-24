"""The master, Rusty by his other name: light enamel, copper trimmings and moustache, goggles pushed up, his favourite wrench."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kin import *  # noqa: E402,F403

steel=mat("steel","#C9CED6",.25,metal=1.0)
enamel=mat("enamel","#FFF9EE",.3,coat=.7,sss=.05,glow=.12); body(enamel,(.96,.93,.92),(.18,.26)); eyes(.12)
hair=mat("moustache","#C9632F",.5,sheen=.4,bump=.3,bump_scale=22); noseM=mat("nose2","#E98A62",.35,coat=.4,sss=.2)


def stache(z=-.2,s=1.0):
    for k in (-1,1):
        clay([((k*(.1+.62*t)*s,surf((.1+.62*t)*s,z,.12-.03*t),z-.03*t-.2*t*t),(.18-.05*t,.15-.04*t,.2-.1*t)) for t in [i/8 for i in range(9)]],hair,voxel=.024,smooth=5)
        for i in range(7):
            x=(.05+.1*i)*s; t=i/7; tube([(k*x,surf(x,z,.24),z+.12-.08*t),(k*(x+.04),surf(x,z,.29),z-.04-.16*t),(k*(x+.09),surf(x+.09,z,.22),z-.2-.2*t)],.045,hair,radii=[.6,1,.2])
    ball((0,surf(0,z,.2),z+.2),(.17,.16,.15),noseM)


stache(-.22,1.08); brows(hair,.5,up=(0,.07))
on([(x,-.74) for x in (-1.02+.102*i for i in range(21))],.045,copper)
ring((0,.0,.86),.93,.08,mat("strap","#4A342A",.7),(R(-4),0,0),(1.0,1.0,1.3))
for k in (-1,1): ball((k*.36,-.92,.96),(.31,.2,.29),mat("gg%d"%k,"#0E3B38",.06,coat=1)); ring((k*.36,-1.04,.96),.3,.07,copper,(R(76),0,k*.18))
for k in (-1,1): ball((k*1.13,0,.08),(.15,.29,.29),copper)
wrench((1.27,-1.1,-.3),(0,R(14),0),.84,steel); hand((1.23,-1.18,-.8),copper,1.1)
wall("#122F45","#4B8DB4",at=6,spread=5.4,center=(0,.4))

studio(key="#FFF3E4", rim="#BFE9FF", key_power=940, rim_power=1100, fill_power=290, target=(0, -.3, .1))
camera(at=(0, -11.5, .8), look=(0, 0, 0.14), lens=92, focus=10.5, stop=2.6)
shoot(out, size, samples)
