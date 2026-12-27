"""Heron D camera head. Absolute axes +X screen right / +Y up / +Z forward, 100U height."""
from pathlib import Path
import runpy
root=Path(__file__).resolve().parents[5]
tools=runpy.run_path(str(root/'scripts/blender/humanoid-plates.py'))
box,slab,pipe,loft=[tools[k] for k in ('box','slab','pipe','loft')]
blue,white,ink,iron,dark,light='crimson','ivory','mask','steel','joint','ion'
paint={blue:'304eb5',white:'ead8c6',ink:'0d1024',iron:'434967',dark:'222640',light:'10e1ff','gold':'ffcb52'}

def shell(b,n,m,rows,r=.25):
    def ring(y,w,d,x=0,z=0,q=.2):
        a,c=w/2,d/2
        t=min(w,d)*q
        return [(x+i,y,z+j) for i,j in [(t-a,c),(a-t,c),(a,c-t),(a,t-c),(a-t,-c),(t-a,-c),(-a,t-c),(-a,c-t)]]
    loft(b,n,m,[ring(*row) for row in rows],r)

def front(b,n,m,points,depth,r=.18):
    slab(b,n,m,points,(0,0,-depth),r)

def helmet(b):
    # The neck stays at Y87. The shell begins at 90.4, with a long raked roof.
    pipe(b,'Neck',ink,(0,-3,0),(0,5,0),4.0,n=12)
    pipe(b,'Neck_Ring',iron,(0,.6,0),(0,1.8,0),4.4,n=12)
    shell(b,'Camera_Hull',dark,[(3.4,7.1,11.8,0,.25),(4.6,10.3,15.1,0,.18),(9.4,10.45,15.3,0,.1),(10.3,8.9,14,0,0)],.25)
    box(b,'UnderLens',ink,(0,4.65,6.9),(6.4,1.7,2.7),.43)
    box(b,'Sensor_Chin',iron,(0,4.24,8.12),(4,.7,.45),.13)
    for s in (-1,1):
        box(b,'Ear_Seal',ink,(s*5.51,6.88,-3.23),(3.28,5.51,7.76),.61)
        box(b,'Ear',iron,(s*5.8,7.08,-3.32),(2.59,4.7,7.63),.52)
        box(b,'Ear_Recess',ink,(s*7.08,7.12,-3.06),(.29,1.5,3.62),.11)
        box(b,'Ear_Latch',dark,(s*7.21,7.02,-3.08),(.14,.58,2.45),.06)
        box(b,'Temple',dark,(s*4.97,7.15,3.49),(.77,3.53,5.22),.23)
    pipe(b,'Optic_Gasket',ink,(0,7.17,6.1),(0,7.17,8.35),2.77,2.72,16)
    pipe(b,'Optic_Rim',iron,(0,7.17,8.32),(0,7.17,8.68),2.22,2.02,16)
    pipe(b,'Optic_Stop',ink,(0,7.17,8.66),(0,7.17,8.84),1.94,1.74,16)
    pipe(b,'MonoEye',light,(0,7.17,8.78),(0,7.17,9.10),1.54,1.34,16)
    pipe(b,'MonoEye_Glint',white,(-.6,7.8,9.09),(-.6,7.8,9.15),.31,n=8)
    shell(b,'Brow_Seal',ink,[(9,9.24,15,0,.42),(9.49,9.6,15.82,0,.44)],.1)
    shell(b,'Brow',white,[(9.34,8.75,15.62,0,.48,.12),(10,9.23,15.51,0,.5,.13),
                          (12.88,6.7,7.1,0,-1.43,.12),(13,6.05,6.72,0,-1.45,.1)],.12)
    box(b,'Back_Sensor',ink,(0,6.84,-7.3),(5,1.6,.95),.24)

