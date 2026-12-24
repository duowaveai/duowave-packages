"""Eve, the ship's computer: a white pebble of a body and a leaf on the head, for she was the first."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kin import *  # noqa: E402,F403

body(white); eyes(); cheeks(); mouth()
tube([(0,0,1.2),(.02,0,1.42),(.1,0,1.58)],.045,mat("stem","#7A4B2B",.6)); ball((.36,-.02,1.62),(.3,.1,.14),mat("leaf","#67C04B",.4,coat=.4),(0,-.45,0)); waves(c="#8FE8FF")
wall("#0D3560","#3F8FD0",at=9,spread=6,center=(0,.3)); stars()

studio(key="#FFF3E4", rim="#BFE9FF", key_power=940, rim_power=1100, fill_power=290, target=(0, -.3, .1))
camera(at=(0, -11.5, .8), look=(0, 0, 0.1), lens=94, focus=10.5, stop=2.6)
shoot(out, size, samples)
