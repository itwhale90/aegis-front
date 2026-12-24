"""H01. Preserve the X helmet and grip, sharpen the hull and leg planes."""
part='Hull'
loft('Keel','Porcelain',[(0,.59,.35,.31,.112,.022),(0,.466,.786,.29,.128,.023),(0,.338,1.06,.2,.102,.021)],.01)
for s,suffix in [(-1,'L'),(1,'R')]:
    part='Hull'
    loft('Pectoral','Shell',[(s*.661,.152,.34,.539,.785,.097),(s*.68,.128,.677,.472,.693,.072),(s*.514,.149,1.014,.194,.411,.044)],.022)
    box('Air scoop','Joint',s*.875,.105,.399,.116,.41,.317,.042)
    part='Shoulder'+suffix
    loft('Mantle lip','Shadow',[(s*.097,-.28,.528,.91,.167,.039),(s*.072,-.243,.729,.826,.119,.028)],.01).rotation_euler.y=s*.216
    part='Shin'+suffix
    vertical('Shin ridge','Porcelain',[(-.355,0,.322,.385,.171,.036),(-.568,0,.367,.361,.154,.033),(-1.123,0,.257,.138,.098,.021)],.009)
    box('Greave vent','Grip',s*.395,-.51,-.048,.094,.296,.346,.042)
    box('Greave insert','Titanium',s*.447,-.51,-.048,.028,.094,.247,.01,.004)
    part='Rifle'
    box('Rail channel','Joint',s*.224,.665,1.05,.096,.086,.89,.015,.004)
box('Front sight','Grip',0,.733,1.41,.16,.129,.189,.02,.008)
box('Muzzle core','Cobalt',0,.32,1.674,.161,.252,.028,.012,.003)
