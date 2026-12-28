extends RefCounted
# All parts are local to the destructible tile, including its service connections.
const IRON:="28333c"
const STEEL:="697985"
const LIP:="a7aaa3"
const RUST:="ac5530"
const DARK:="151e28"
const LAMP:="ffbb67"

func build(yard,kind:String,pos:Vector3):
	yard.box(Vector3(0,.11,0),Vector3(2.10,.22,2.1),"494e51")
	yard.box(Vector3(0,.25,0),Vector3(1.98,.12,1.98),DARK)
	var side:=1 if (roundi(pos.x)+roundi(pos.z))%2==0 else -1
	match kind:
		"depot":depot(yard,side)
		"relay":relay(yard,side)
		"silo":silo(yard,side)

# Paired shutter doors, recessed lintels and a roof-mounted air handler.
func depot(yard,s:int):
	yard.box(Vector3(0,.95,0),Vector3(1.65,1.32,1.59),IRON)
	for d in [-1,1]:
		yard.box(Vector3(0,.91,.81*d),Vector3(1.26,1.19,.08),"535e64")
		for k in 3:yard.box(Vector3(0,.55+k*.26,.86*d),Vector3(1.26,.053,.04),DARK)
		yard.box(Vector3(0,1.36,.87*d),Vector3(1.34,.19,.14),DARK)
		yard.box(Vector3(0,1.36,.95*d),Vector3(.93,.072,.035),LAMP,true)
		yard.box(Vector3(0,1.53,.87*d),Vector3(1.77,.12,.38),"d18c43")
		for end in [-1,1]:
			yard.box(Vector3(end*.79,.95,.79*d),Vector3(.2,1.36,.22),STEEL)
		yard.box(Vector3(d*.88,1.12,0),Vector3(.13,.26,1.38),RUST)
	yard.box(Vector3(0,1.68,0),Vector3(1.89,.18,1.79),LIP)
	yard.box(Vector3(0,1.79,0),Vector3(1.68,.06,1.55),"485560")
	yard.box(Vector3(.27*s,1.99,0),Vector3(.89,.42,1.22),STEEL)
	yard.box(Vector3(.27*s,2.21,0),Vector3(.77,.04,1.06),DARK)
	for k in 4:yard.box(Vector3(.27*s,2.24,k*.24-.36),Vector3(.78,.04,.092),LIP)
	yard.pipe(Vector3(-.50*s,1.93,.04),Vector3.BACK,1.23,.14,RUST)
	yard.box(Vector3(-.52*s,1.93,-.58),Vector3(.38,.29,.21),IRON)

# Elevated glazed control cabin, power risers, staggered radio masts.
func relay(yard,s:int):
	yard.box(Vector3(0,1.08,0),Vector3(1.35,1.61,1.36),IRON)
	for d in [-1,1]:
		yard.box(Vector3(.69*d,1.04,0),Vector3(.27,1.51,1.38),STEEL)
		yard.pipe(Vector3(.39*d,1.05,.77*s),Vector3.UP,1.56,.115,RUST)
		yard.box(Vector3(.39*d,.82,.78*s),Vector3(.28,.13,.28),LIP)
		yard.box(Vector3(.81*d,1.15,0),Vector3(.14,.35,1.42),RUST)
	yard.box(Vector3(0,1.85,0),Vector3(2.08,.20,2.02),DARK)
	yard.box(Vector3(0,2.05,0),Vector3(1.86,.24,1.79),STEEL)
	yard.box(Vector3(0,2.30,0),Vector3(1.74,.27,1.65),"f29441",true)
	for d in [-1,1]:
		for x in [-1,0,1]:yard.box(Vector3(.80*x,2.30,.824*d),Vector3(.135,.30,.14),IRON)
		yard.box(Vector3(.88*d,2.30,0),Vector3(.08,.31,.3),IRON)
	yard.box(Vector3(0,2.51,0),Vector3(2.06,.18,1.98),LIP)
	yard.box(Vector3(0,2.61,0),Vector3(1.78,.08,1.71),IRON)
	yard.box(Vector3(-.32*s,2.79,0),Vector3(.67,.33,1.12),STEEL)
	yard.box(Vector3(.44*s,3.17,0),Vector3(.10,1.09,.10),LIP)
	yard.box(Vector3(.44*s,3.71,0),Vector3(.14,.14,.14),"ff5424",true)
	yard.box(Vector3(.44*s,3.24,0),Vector3(.39,.41,.17),RUST,false,.46)

# Refractory pressure vessel with an offset bypass, valve and capped exhaust.
func silo(yard,s:int):
	var axis:=Vector3.UP
	var center:=Vector3(-.17*s,0,0)
	yard.pipe(center+axis*1.48,axis,2.42,.78,"8b7968")
	for h in [.51,1.99,2.61]:
		yard.pipe(center+axis*h,axis,.19,.864,IRON)
	yard.pipe(center+axis*2.34,axis,.32,.80,RUST)
	yard.pipe(center+axis*2.79,axis,.21,.64,STEEL)
	yard.pipe(center+axis*3.05,axis,.38,.32,DARK)
	yard.pipe(center+axis*3.24,axis,.13,.45,LIP)
	yard.pipe(center+axis*3.31,axis,.05,.32,DARK)
	yard.pipe(Vector3(.81*s,1.61,0),axis,2.65,.146,RUST)
	yard.pipe(Vector3(.48*s,2.9,0),Vector3.RIGHT,.83,.143,RUST)
	for h in [.62,1.42,2.57]:
		yard.box(Vector3(.72*s,h,0),Vector3(.61,.13,.41),IRON)
	yard.pipe(Vector3(.82*s,1.77,.17),Vector3.BACK,.38,.082,STEEL)
	yard.pipe(Vector3(.82*s,1.77,.38),Vector3.BACK,.081,.21,"dd602d")
	for d in [-1,1]:
		yard.box(Vector3(-.17*s,1.53,.785*d),Vector3(.49,1.17,.16),IRON)
		yard.box(Vector3(-.17*s,1.53,.88*d),Vector3(.135,.87,.04),LAMP,true)
