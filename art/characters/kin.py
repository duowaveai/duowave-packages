"""Deevi's kin: a capsule for a body, two dark capsules for eyes, hands that hover beside it. All four characters are built
of these parts on the portraits' kit. Importing the module reads the arguments and opens an empty scene."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "apps")]
from kit import *  # noqa: E402,F401,F403
from kit import args, ball, bpy, clay, mat, put, ring, slab, start, tube  # noqa: E402
from parts import hold, swept, under  # noqa: E402

R = math.radians
out, size, samples = args()
start()
ink=mat("ink","#131A22",.1,coat=1.0)
gold=mat("gold","#EDBB57",.2,metal=.95,coat=.3)
copper=mat("copper","#E07A45",.24,metal=.9,coat=.4)
white=mat("shell","#FFFDF8",.25,coat=.8,sss=.08,glow=.2)
red=mat("red","#CF3038",.4,coat=.3,sheen=.3)
black=mat("black","#1B2030",.42,sheen=.15,coat=.3)
satin=mat("satin","#2D3550",.22,coat=.7)
china=mat("china","#FFFFFF",.2,coat=1,glow=.08)
blushm=mat("blush","#FF9C84",.5,sss=.2)
pale=mat("glass","#EAF6FF",.05,coat=1.0)
pale.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value=.28
B=dict(r=(.98,.94,.96),s=(.16,.2))


def cube(at,size,m,power=0.42,turn=(0,0,0)):
    """A soft cube: a ball pushed towards a box."""
    o=ball((0,0,0),1,m,seg=96)
    for v in o.data.vertices:
        v.co=[math.copysign(abs(c)**power,c) for c in v.co]
    o.scale=size; o.location=at; o.rotation_euler=turn
    return o


def surf(x,z,lift=0.0):
    (rx,ry,rz),(sx,sz)=B["r"],B["s"]
    a=max(0,abs(x)-sx)/rx; b=max(0,abs(z)-sz)/rz
    return -ry*math.sqrt(max(.0,1-a*a-b*b))-lift


def lean(x): return math.asin(max(-.95,min(.95,(abs(x)-B["s"][0])/B["r"][0])))*(1 if x>0 else -1) if abs(x)>B["s"][0] else 0


def body(m,r=None,s=None):
    if r: B.update(r=r,s=s)
    return swept(B["r"],B["s"],m)


def eyes(z=.14, gap=.4, s=1.0):
    """Deevi's own eyes: two dark capsules with a spark."""
    for k in (-1, 1):
        x = k * gap
        e = swept((.2 * s, .08, .2 * s), (0, .17 * s), ink, seg=48)
        e.location, e.rotation_euler = (x, surf(x, z) + .02, z), (0, 0, lean(x))
        ball((x - .065 * s, surf(x, z) - .085, z + .2 * s), .045 * s, mat("spark", "#FFFFFF", .1, glow=3), seg=24)


def cheeks(gap=.78,z=-.22,s=1.0):
    for k in (-1,1): ball((k*gap,surf(k*gap,z)+.01,z),(.15*s,.05,.09*s),blushm,(0,0,lean(k*gap)))


def mouth(z=-.25,w=.13,d=.07,m=None): tube([(w*t,surf(w*t,z,.015),z-d*(1-t*t)) for t in (-1,-.5,0,.5,1)],.028,m or ink,radii=[.7,1,1,1,.7])


def on(pts,rad,m,lift=.0,radii=None): return tube([(x,surf(x,z,lift),z) for x,z in pts],rad,m,radii=radii)


def bow(z,m,s=1.0,y=None):
    y=surf(0,z,.08) if y is None else y
    for k in (-1,1): clay([((k*.15*s,y,z),(.12*s,.1,.1*s)),((k*.33*s,y+.02,z),(.15*s,.12,.2*s)),((k*.46*s,y+.05,z),(.1*s,.09,.24*s))],m,voxel=.02,smooth=6)
    ball((0,y-.07,z),(.11*s,.1,.12*s),m)


def hand(at,m=white,s=1.0,up=False,side=1):
    x,y,z=at; p=[((x,y,z),(.21*s,.19*s,.21*s)),((x-side*.17*s,y-.06,z+.1*s),(.075*s,.08*s,.12*s),(0,-.4*side,0))]
    if up: p+=[((x,y-.02,z+.2*s+.075*k*s),(.075*s,.075*s,.085*s)) for k in range(5)]
    return clay(p,m,voxel=.02,smooth=6)


def brows(m,z=.62,gap=.4,up=(0,.1),w=.24):
    for k,u in ((-1,up[0]),(1,up[1])): clay([((k*gap+w*t,surf(k*gap+w*t,z+u,.02),z+u+.07*(1-t*t)),(.09,.08,.065)) for t in (-1,-.6,-.2,.2,.6,1)],m,voxel=.018,smooth=4)


def bagel(at,r,turn=(0,0,0),n=34,tube_r=.44,flat=1.0):
    dough=mat("dough","#DE9040",.38,sss=.25,coat=.5,bump=.15,bump_scale=9); se=mat("sesame","#FFEBC0",.5,sss=.2); po=mat("poppy","#1D1A22",.5)
    h=under("bagel"); hold(h,ring((0,0,0),1,tube_r,dough)); q=random.Random(4)
    for _ in range(n):
        a,b=q.uniform(0,math.tau),q.uniform(-1.3,1.3); d=1+(tube_r+.005)*math.sin(b); w=tube_r/.44
        hold(h,ball((d*math.cos(a),d*math.sin(a),(tube_r+.005)*math.cos(b)),(.075*w,.045*w,.035*w),se if q.random()<.75 else po,(0,0,a+q.uniform(-1,1)),seg=12))
    h.location,h.rotation_euler,h.scale=at,turn,(r,r,r*flat); return h


def waves(z=-1.36,c="#FFC98A"):
    for k in range(3): ring((0,0,z-.19*k),.62-.17*k,.045,mat("wave",c,.4,glow=2.4-.6*k),scale=(1,.55,1))


def stars(n=70,y=8):
    for _ in range(n): ball((random.uniform(-5,5),y,random.uniform(-4,5)),random.choice((.012,.02,.032)),mat("s","#FFF3D8",.5,glow=random.uniform(3,9)),seg=8)


def wrench(at,turn,s,m):
    o=slab([(-.22,1.2),(-.42,1.0),(-.38,.66),(-.15,.5),(-.15,-1.0),(.15,-1.0),(.15,.5),(.38,.66),(.42,1.0),(.22,1.2),(.17,.88),(-.17,.88)],.18,m,at=at,turn=turn,bevel=.05); o.scale=(s,)*3
