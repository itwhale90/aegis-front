"""Blender 4.5 · build-regulus.py -- --face r10 --lance"""

def detailed_lance(mount, point, shaft):
    # Distances along the original grip axis. The last two cutting edges
    # converge at station 92, used by both contact tests and the R15 sparks.
    shaft('Shaft','Steel',-19,36,1.64,1.74)
    shaft('Grip','Graphite',-6.6,6.45,1.88,1.88)
    shaft('Pommel','Trim',-21.6,-20.4,1.86,2.97)
    shaft('Pommel','Trim',-20.4,-17.3,2.97,2.76)
    shaft('Socket','Graphite',-17.3,-15.2,2.51,1.8)
    shaft('Socket','Graphite',21.5,28,2.44,2.44)
    shaft('Collar','Trim',22.2,27,3.06,3.06)
    shaft('Socket','Graphite',31,41,2.3,3.6)

    # Eight-sided ferrule, a red armoured spine and two raised ivory blades.
    # The wide bevel along each blade reflects the light at grazing angles.
    def rail(name,tone,profiles):
        sections=[]
        for t,lo,hi,w in profiles:
            b=(hi-lo)*.25
            sections.append([point(t,h,d) for h,d in (
                (hi,.48*w),(hi-b,w),(lo+b,w),(lo,.48*w),
                (lo,-.48*w),(lo+b,-w),(hi-b,-w),(hi,-.48*w))])
        rings(mount,name,tone,sections,0,'Lance')
    rail('Guard','Ceramic',[(33,-3.95,3.95,3.85),(35,-5.62,5.62,4.3),
                            (40,-5.62,5.62,4.3),(42,-4.15,4.15,4.13)])
    rail('Socket','Graphite',[(41,-5,5,4.64),(43,-5.6,5.6,4.6)])
    rail('Head','Plate',[(41,-5,5,4.4),(46,-7,7,5.05),(57,-6.6,6.6,4.75),
                         (65,-3.1,3.1,3.1),(85,-.24,.24,.53)])
    for s in (-1,1):
        def flank(name,tone,profiles):
            rail(name,tone,[(t,min(s*a,s*b),max(s*a,s*b),w) for t,a,b,w in profiles])
        flank('Head','Plate',[(40,4.6,5.9,3),(44,5.4,8.45,3.9),
              (53,5.1,7.94,3.57),(57,5.3,6.3,2.95)])
        flank('Edge','Ceramic',[(55,7.46,8.6,1.3),(62,3.94,7.95,3.32),
              (71,1.78,5.73,2.74),(85,.38,1.93,1.08),(92,0,.07,.05)])
        flank('Edge','Ceramic',[(47,8.21,8.6,.71),(53,7.5,9.58,2.49),
              (57,5.3,9.23,3.39),(62,3.18,8.02,4.03),(66,3.1,5.47,3.73)])
        # Recessed graphite bezel and amber lens on BOTH faces. Leave the
        # central crimson rib visible between the two white cutting edges.
        def inset(name,tone,outline,inner,outer):
            rings(mount,name,tone,[[point(t,h,s*d) for t,h in outline]
                                    for d in (inner,outer)],.055,'Lance')
        inset('Socket','Graphite',[(32,-2.55),(37.6,-2.55),(38.3,-1.46),
                                   (38.3,1.46),(37.6,2.55),(32,2.55)],2.39,4.48)
        inset('Shaft','Steel',[(32,-1.27),(37,-1.27),(37,1.27),(32,1.27)],4.39,4.58)
        inset('Socket','Graphite',[(44,-3.18),(44,3.18),(56,3.18),(59.8,0),
                                   (57.5,-3.18)],3.4,5.27)
        inset('Light','Glass',[(45,-1.65),(45.4,2.08),(55.3,2.08),(58.48,0),
                               (56.8,-2.08),(45.4,-2.08)],5.2,5.52)
        inset('Core','Glass',[(46.3,.08),(46.8,1.05),(55,1.05),(56.8,.08),
                              (55,-.23),(46.8,-.23)],5.49,5.62)
        # Stepped ceramic inlay above the aperture. The opposite face has
        # the same relief, so rolling the lance does not erase its outline.
        inset('Socket','Graphite',[(54,5.1),(56.7,8.5),(63,7.7),(68.7,3),
                                   (66.6,2.05),(59,2.35)],1.85,5.07)
        inset('Edge','Ceramic',[(55.4,5.2),(57.5,7.7),(62.5,7.08),(67.2,3.29),
                                (66.3,2.82),(59.3,3.17)],4.97,5.34)
        inset('Edge','Ceramic',[(53.4,-8.88),(57.25,-4.14),(60.3,-2.59),
                                (66.7,-2.36),(65.6,-7.17)],2.5,4.66)
