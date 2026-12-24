"""The cat who appointed himself director: a bow tie and a glass of milk with a bagel on its rim."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kin import *  # noqa: E402,F403

fur=mat("fur","#FF9B3D",.42,coat=.35,sss=.2,sheen=.3,glow=.06); pink=mat("pink","#FF9A96",.4,coat=.4,sss=.2); cream=mat("cr","#FFF0DA",.42,coat=.3,sss=.2)
paint(fur,"#D2611A",[((0,-.6,1.02),(.075,.9,.3)),((-.24,-.6,.98),(.065,.9,.23),(0,.14,0)),((.24,-.6,.98),(.065,.9,.23),(0,-.14,0))]+[((k*1.15,-.3,z),(.3,.8,.055),(0,k*-.1,0)) for k in (-1,1) for z in (.05,-.14)],soft=.3)
def cat(z=.2):
    plain=mat("ear","#FF9B3D",.42,coat=.35,sss=.2,sheen=.3,glow=.06); T=B["r"][2]+B["s"][1]
    for s in (-1,1): horn((s*.62,.02,T-.32),.78,.4,.18,plain,lean=s*.3,voxel=.022,smooth=30); horn((s*.63,-.13,T-.24),.58,.24,.1,pink,lean=s*.3,voxel=.018,smooth=30)
    eyes(z,.42); zz=z-.34
    clay([((-.13,surf(.13,zz,.0),zz),(.19,.11,.14)),((.13,surf(.13,zz,.0),zz),(.19,.11,.14))],cream,voxel=.018,smooth=6)
    clay([((-.045,surf(0,zz,.13),zz+.09),(.065,.05,.045)),((.045,surf(0,zz,.13),zz+.09),(.065,.05,.045)),((0,surf(0,zz,.13),zz+.06),(.045,.045,.045))],pink,voxel=.01,smooth=4)
    for s in (-1,1):
        tube([(0,surf(0,zz,.13),zz+.03),(s*.03,surf(0,zz,.13),zz-.05),(s*.12,surf(.12,zz,.125),zz-.07),(s*.18,surf(.18,zz,.1),zz-.02)],.018,ink)
        for d,l in ((.03,.1),(-.05,-.05)): tube([(s*.32,surf(.32,zz,.05),zz+d),(s*.85,surf(.6,zz,.3),zz+d+l*.5),(s*1.4,surf(.9,zz,.25),zz+d+l*1.3)],.014,mat("wh","#FFFFFF",.3,glow=.3),radii=[1.2,1,.4])
body(fur); cat(.2); bow(-.56,satin,1.25)
X,Y,Z=1.06,-1.4,-.46; o=[(0,-.62),(.34,-.6),(.34,-.55),(.07,-.48),(.065,-.1),(.22,.02),(.38,.24),(.42,.52),(.39,.52),(.345,.26),(.18,.06),(0,.03)]
def spin(pts,m):
    me=bpy.data.meshes.new("spin"); n=72; v=[(r*math.cos(math.tau*k/n),r*math.sin(math.tau*k/n),z) for r,z in pts for k in range(n)]
    me.from_pydata(v,[],[(a*n+k,a*n+(k+1)%n,(a+1)*n+(k+1)%n,(a+1)*n+k) for a in range(len(pts)-1) for k in range(n)]); ob=bpy.data.objects.new("spin",me); bpy.context.collection.objects.link(ob); ob.location=(X,Y,Z); ob.scale=(1.15,)*3; ob.rotation_euler=(0,R(7),0); return put(ob,m)
spin(o,pale); spin([(0,.045),(.18,.07),(.335,.27),(.385,.46),(0,.46)],mat("milk","#FFFFFF",.3,glow=.5)); bagel((X+.36,Y-.14,Z+.58),.25,(R(78),0,R(-16)),14,.42)
hand((X-.02,Y-.02,Z-.34),cream,1.05)
wall("#0C3A3A","#247C72",at=6,spread=5.4,center=(0,.4))

studio(key="#FFF3E4", rim="#BFE9FF", key_power=940, rim_power=1100, fill_power=290, target=(0, -.3, .1))
camera(at=(0, -11.5, .8), look=(0, 0, 0.2), lens=90, focus=10.5, stop=2.6)
shoot(out, size, samples)
