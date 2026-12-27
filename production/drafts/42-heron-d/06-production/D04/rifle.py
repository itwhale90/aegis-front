"""Heron D service rifle. Local SD-02 trigger origin, +Z forward, Y up."""
from pathlib import Path
import runpy


def rifle(m):
    root = Path(__file__).resolve().parents[5]
    tools = runpy.run_path(str(root / "scripts/blender/humanoid-plates.py"))
    dark, steel, black, cyan = 'joint', 'steel', 'mask', 'ion'

    def profile(name, tone, width, contour, edge=.25):
        tools['slab'](m, 'Rifle_' + name, tone,
                      [(-width/2, y, z) for z, y in contour], (width, 0, 0), edge)

    def box(name, tone, center, size, edge=.2, rotation=(0, 0, 0)):
        tools['box'](m, 'Rifle_' + name, tone, center, size, edge, rotation)

    def tube(name, tone, z0, z1, radius):
        tools['pipe'](m, 'Rifle_' + name, tone, (0, 6, z0), (0, 6, z1), radius, n=12)

    # Retracted field stock fits above the trigger wrist in two-hand carry.
    box('Tang', steel, (.68, 7.7, -4.55), (3.2, 2.3, 7.85), .43)
    box('Butt', dark, (.72, 7.7, -7.4), (3.9, 3.25, 2.6), .42)
    box('Pad', black, (.4, 7.95, -8.86), (4, 3, 1.1), .23)
    profile('Receiver', dark, 7, [(-4, 3), (-4, 9), (-2, 11), (12, 11),
                                  (16, 9), (19, 8), (19, 2), (9, 2), (7, 3)])
    profile('Pistol', black, 3.4, [(-4, -5.1), (-1, 4), (3, 4), (0, -5.1)])
    box('Guard', steel, (0, -.7, 4.4), (3, 1, 5))
    box('Guard', steel, (0, 1, 6.6), (3, 3.7, 1.1))
    profile('Magazine', steel, 5.3, [(9, 2.8), (16, 2.8), (17, -9), (10, -9.4)])
    box('Floor', black, (0, -9, 13.5), (5.9, 1.5, 7.8))

    # Open sight bridge and slotted handguard. The underside is the A10 support pad.
    profile('BridgeRear', steel, 4.3, [(1, 10.5), (3.5, 15.5), (6, 15.5), (4, 10.5)])
    profile('BridgeFront', steel, 4.3, [(14, 10.5), (12, 15.5), (14.5, 15.5), (17, 9)])
    box('Bridge', steel, (0, 14.75, 9), (4.3, 1.8, 11.5))
    box('Rail', black, (0, 10.55, 10), (5.8, 1.25, 16))
    box('Shroud', dark, (0, 6, 27), (7.1, 8, 22), .75)
    box('Spine', steel, (0, 9.83, 27), (5.9, .67, 21.2), .24)
    box('Support', dark, (0, 1.9, 26.8), (6.3, 1.7, 14))
    for s in (-1, 1):
        box('Selector', steel, (s*3.5, 6.5, 5), (1, 4, 12))
        box('Readout', black, (s*4, 7.4, 4.6), (.45, 2.6, 5.3), .1)
        box('Charge', cyan, (s*4.28, 7.4, 4.6), (.23, 1.2, 4.2), .05)
        box('Port', black, (s*3.51, 7.15, 13.5), (.35, 1.7, 4.25), .16)
        for z in (19.6, 24.5, 29.4, 34.3):
            box('Vent', black, (s*3.57, 6.35, z), (.31, 1.7, 3.35), .14)
        for z in (11.5, 14.5):
            box('Channel', dark, (s*2.68, -3.6, z), (.28, 8.1, .78), .06, (-5, 0, 0))
        box('BrakeSlot', black, (s*2.17, 6, 50), (.24, 1.36, 3.25), .1)

    tube('Collar', steel, 37.5, 39.9, 2.45)
    tube('Barrel', steel, 39.6, 47.4, 1.36)
    tube('Brake', steel, 46.9, 52.85, 2.2)
    tube('Bore', black, 52.8, 53, 1.47)
