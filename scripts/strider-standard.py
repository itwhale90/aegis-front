"""H02. Swept helmet, light armour and amber sword."""
part='Head'
for obj in list(sockets[part].children):
    if obj.name.startswith('Center fin'):
        bpy.data.objects.remove(obj,do_unlink=True)
    elif 'visor' in obj.name.lower() or 'glass' in obj.name.lower():
        if obj.data.materials[0].name in ('Cobalt','Ice'):
            obj.data.materials[0]=mats['Brass']
part='Hull'
clear_socket(part,('Backbone','Chest shell','Sternum wedge','Shoulder bridge','Vent frame'))
box('Heat sink','Brass',0,.031,1.09,.52,.104,.031,.014,.004)
for s,suffix in [(-1,'L'),(1,'R')]:
    part='Head'
    loft('Swept horn','Shell',[(s*.68,1.338,-1.22,.083,.141,.023),(s*.47,.686,-.326,.232,.364,.043),(s*.41,.341,.312,.193,.232,.048)],.013)
    part='Shoulder'+suffix
    clear_socket(part,('Bearing',))
    vertical('Wing pad','Shell',[(.48,0,-.31,.618,.925,.127),(.29,s*.097,-.09,1.25,1.21,.188),(-.083,s*.124,.06,.944,.944,.15),(-.316,s*.083,.166,.593,.693,.121)])
    loft('Shoulder jet','Grip',[(s*.171,-.015,-1.248,.458,.484,.098),(s*.101,.055,-.596,.786,.726,.132),(0,0,-.15,.538,.602,.13)])
    box('Afterburner','Brass',s*.171,-.015,-1.26,.316,.316,.069,.092)
    part='Thigh'+suffix
    clear_socket(part,('Femur','Knee recess','Thigh wedge'))
    part='Shin'+suffix
    clear_socket(part,('Tibia','Ankle socket'))
    vertical('Blade shin','Shell',[(-.178,0,-.16,.488,.916,.109),(-.529,0,-.07,.678,.843,.101),(-1.367,0,.074,.333,.426,.074)])
    vertical('Jet collar','Grip',[(-.132,s*.292,-.528,.282,.588,.073),(-.498,s*.326,-.441,.443,.757,.091),(-.914,s*.297,-.403,.316,.513,.079)])
    box('Jet outlet','Brass',s*.298,-.905,-.426,.229,.156,.378,.051)
    part='Hand'+suffix
    clear_socket(part)
    box('Glove','Grip',0,-.153,0,.478,.523,.591,.088)
    for z in (-.183,0,.183):
        box('Digit','Titanium',s*.164,-.229,z,.211,.338,.141,.036)
    for key in ('Thigh','Cuff','Arm','Knee'):
        for obj in sockets[key+suffix].children:
            obj.scale.x*=.78
            obj.scale.y*=.83
    part='Shin'+suffix
    vertical('Calf flare','Brass',[(-.471,s*.506,-.493,.101,.335,.04),(-.717,s*.456,-.418,.124,.447,.044),(-.924,s*.339,-.35,.079,.26,.024)])
part='Rifle'
clear_socket(part)
box('Wrist plate','Shadow',.241,-.08,-.01,.132,.311,.464,.042)
part='HandL'
box('Sword grip','Joint',0,-.148,.041,.198,.216,1.23,.042)
box('Blade guard','Grip',0,-.15,.552,.451,.491,.277,.091)
loft('BladeEdge','Brass',[(0,-.15,.588,.14,.217,.031),(0,-.15,1.01,.232,.419,.062),(0,-.15,3.67,.026,.031,.006)],.005)
